import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppRoutes } from '@/app/App'
import { AuthProvider } from '@/lib/authContext'
import { TEST_TOKEN_STORAGE_KEY } from '@/lib/api'

function renderAt(initialRoute: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('SkillMap X Frontend Core Suites', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('renders Landing Page with core branding and navigation CTAs', () => {
    renderAt('/')
    expect(screen.getByText(/Know Your Skills\. Prove Your Abilities/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Get Started/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Sign In to Workspace/i })).toBeInTheDocument()
  })

  it('validates registration form errors cleanly', async () => {
    const user = userEvent.setup()
    renderAt('/register')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(await screen.findByText(/Full name is required/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument()
  })

  it('redirects unauthenticated users from protected /dashboard to /login', async () => {
    renderAt('/dashboard')
    expect(await screen.findByText(/Sign in to SkillMap X/i)).toBeInTheDocument()
  })

  it('renders authenticated Dashboard with mocked backend readiness data', async () => {
    window.localStorage.setItem(TEST_TOKEN_STORAGE_KEY, 'valid-test-jwt')
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/auth/session')) {
        return new Response(
          JSON.stringify({
            id: 'u1',
            email: 'student@test.edu',
            full_name: 'Student One',
            role: 'student',
            onboarding_completed: true,
            target_career_id: 'c1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/readiness')) {
        return new Response(
          JSON.stringify({
            career_id: 'c1',
            career_title: 'AI Engineer',
            formula: 'weighted',
            overall_readiness: 68.5,
            technical_competency: 72.0,
            foundational_competency: 60.0,
            evidence_confidence: 80.0,
            total_weight: 5,
            skills_assessed_count: 3,
            skills_total_count: 5,
            skill_gaps: [],
            strongest_skills: [],
            weakest_skills: [],
            recommended_next_actions: ['Complete RAG assessment'],
            breakdown: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ plan: null, tasks: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    renderAt('/dashboard')
    await waitFor(() => {
      expect(screen.getByText('68.5%')).toBeInTheDocument()
      expect(screen.getByText('80%')).toBeInTheDocument()
      expect(screen.getByText(/Target Career: AI Engineer/i)).toBeInTheDocument()
    })
  })
})
