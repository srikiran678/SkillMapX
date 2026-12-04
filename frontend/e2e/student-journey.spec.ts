import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const tokenFile = path.resolve(__dirname, '../../scripts/.e2e_token.txt')

test('complete SkillMap X browser student journey (desktop & mobile)', async ({ page }) => {
  // 1. Public landing page & auth navigation
  await page.goto('/')
  await expect(page.getByText(/Know Your Skills\. Prove Your Abilities/i)).toBeVisible()

  // Inject signed E2E test JWT issued by e2e_backend.py
  const token = fs.readFileSync(tokenFile, 'utf-8').trim()
  await page.evaluate((t) => {
    window.localStorage.setItem('skillmap_x_access_token', t)
  }, token)

  // 2. Onboarding wizard -> complete onboarding
  await page.goto('/onboarding')
  await expect(page.getByText(/Guided Student Onboarding/i)).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /Complete Onboarding/i }).click()

  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByText(/Overall Career Readiness/i)).toBeVisible()

  // 3. Career Explorer -> switch target to Backend Developer, then select AI Engineer
  await page.goto('/careers')
  await expect(page.getByText(/Career Intelligence Explorer/i)).toBeVisible()
  await page.getByRole('button', { name: /Backend Developer/i }).first().click()
  await page.getByRole('button', { name: /Set as Target Career/i }).click()
  await expect(page.getByText(/Target career updated to Backend Developer/i)).toBeVisible()
  await page.getByRole('button', { name: /AI Engineer/i }).first().click()
  await page.getByRole('button', { name: /Set as Target Career/i }).click()
  await expect(page.getByText(/Target career updated to AI Engineer/i)).toBeVisible()

  // 4. Skill Map (@xyflow/react)
  await page.goto('/skill-map')
  await expect(page.getByText(/DAG Verified/i)).toBeVisible()

  // 5. Generate & submit assessment -> verify results + readiness update
  await page.goto('/assessments')
  await page.getByRole('button', { name: /Generate Assessment/i }).click()
  await expect(page.getByText(/Practical Python & Architecture Check/i)).toBeVisible()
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

  // 8. Responsive mobile layout check
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/dashboard')
  await expect(page.getByRole('button', { name: /Open navigation menu/i })).toBeVisible()
})
