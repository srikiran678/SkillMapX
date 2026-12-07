import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const tokenFile = path.resolve(__dirname, '../../scripts/.e2e_token.txt')

test('complete SkillMap X browser student journey (desktop & mobile)', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('pageerror', (err) => consoleErrors.push(err.message))

  // 1. Public landing page, recovery routes, and protected-route check
  await page.goto('/')
  await expect(page.getByText(/Your Skills Define Your Future/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'AI Agent Developer' })).toBeVisible()

  // Unauthenticated protected route redirects cleanly to /login
  await page.goto('/onboarding')
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByText(/Welcome Back\./i)).toBeVisible()

  // Public auth recovery page loads cleanly and /register uses direct signup without email verification
  await page.goto('/forgot-password')
  await expect(page.getByText(/Reset your password/i)).toBeVisible()

  await page.goto('/register')
  await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible()
  await expect(page.getByText(/Verify your email address/i)).toHaveCount(0)

  // Inject signed E2E test JWT issued by e2e_backend.py
  const token = fs.readFileSync(tokenFile, 'utf-8').trim()
  await page.evaluate((t) => {
    window.localStorage.setItem('skillmap_x_access_token', t)
  }, token)

  // 2. 6-step Onboarding wizard -> complete onboarding with persisted state
  await page.goto('/onboarding')
  await expect(page.getByRole('heading', { name: /1\. Personal Information/i })).toBeVisible()
  await page.getByPlaceholder(/National Institute of Technology/i).fill('State Tech Institute')
  await page.getByRole('button', { name: 'Continue' }).click()

  await expect(page.getByRole('heading', { name: /2\. Technical Background/i })).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByPlaceholder(/National Institute of Technology/i)).toHaveValue(
    'State Tech Institute',
  )
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /3\. Career Interests/i })).toBeVisible()

  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /4\. Career Goals/i })).toBeVisible()

  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /5\. Learning Preferences/i })).toBeVisible()

  await page.getByRole('button', { name: /Review Summary/i }).click()
  await expect(page.getByRole('heading', { name: /6\. Profile Summary/i })).toBeVisible()
  await expect(page.getByText(/College: State Tech Institute/i)).toBeVisible()
  await page.getByRole('button', { name: /Complete Onboarding/i }).click()

  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByText(/Overall Career Readiness/i)).toBeVisible()
  await expect(page.getByText(/AI Career Recommendations/i)).toBeVisible()

  // 3. Career Explorer -> live online market skill sync + switch target career
  await page.goto('/careers')
  await expect(page.getByText(/Career Intelligence Explorer/i)).toBeVisible()
  await page.getByRole('button', { name: /Backend Developer/i }).first().click()
  await page.getByRole('button', { name: /Set as Target Career/i }).click()
  await expect(page.getByText(/Target career updated to Backend Developer/i)).toBeVisible()
  await page.getByRole('button', { name: /AI Engineer/i }).first().click()
  await page.getByRole('button', { name: /Set as Target Career/i }).click()
  await expect(page.getByText(/Target career updated to AI Engineer/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: /Demanding Skills Suggested For You/i })).toBeVisible()
  await page.getByRole('button', { name: /Import Live Market Skills \(Online\)/i }).click()
  await expect(page.getByText(/live postings for AI Engineer/i)).toBeVisible({ timeout: 20000 })

  // 4. Interactive Skill Map (@xyflow/react)
  await page.goto('/skill-map')
  await expect(page.getByText(/DAG Verified/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: /Skill Inspector/i })).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/Self-reported skill baseline saved on your skill map/i)).toBeVisible()
  await page.getByPlaceholder(/Search skill or category/i).fill('Python')
  await page.getByRole('button', { name: /All \(/i }).click()

  // 5. Generate & submit assessment -> verify results + readiness update
  await page.goto('/assessments')
  await page.getByRole('button', { name: /Generate Assessment/i }).click()
  await expect(
    page.getByRole('heading', { name: /Practical Python & Architecture Check/i }),
  ).toBeVisible()
  await page.getByLabel('Pydantic models').check()
  await page.getByLabel('AsyncSession').check()
  await page.getByLabel('create_async_engine').check()
  await page
    .getByPlaceholder(/Write your technical answer/i)
    .fill('AI inferred claims must be verified through practical assessment before updating readiness.')
  await page.getByRole('button', { name: /Submit Assessment/i }).click()

  await expect(page).toHaveURL(/\/assessments\/.*\/results/)
  await expect(page.getByText(/Verified Assessment Score/i)).toBeVisible()

  // 6. Learning plan generation
  await page.goto('/learning')
  await page.getByRole('button', { name: /Generate Plan/i }).click()
  await expect(page.getByText(/AI Engineer Priority Execution Plan/i)).toBeVisible()

  // 7. Analytics & Report
  await page.goto('/analytics')
  await expect(page.getByText(/Career Readiness Over Time/i)).toBeVisible()

  await page.goto('/report')
  await expect(page.getByText(/Skill Verification Matrix/i)).toBeVisible()

  // 8. Responsive mobile layout check + no horizontal overflow
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Open navigation drawer/i })).toBeVisible()
  const overflowLanding = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(overflowLanding).toBe(false)

  await page.goto('/dashboard')
  await expect(page.getByRole('button', { name: /Open navigation menu/i })).toBeVisible()

  expect(consoleErrors).toEqual([])
})
