import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppRoutes } from '@/app/App'
import { AuthProvider } from '@/lib/authContext'
import { TEST_TOKEN_STORAGE_KEY } from '@/lib/api'
import { supabase } from '@/lib/supabase'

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

describe('SkillMap X Landing, Auth, Recovery & Onboarding Suites', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('renders SaaS Landing Page with navigation, pillars, features, workflow, and CTAs', () => {
    renderAt('/')
    expect(screen.getByText(/Your Skills Define Your Future/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Explore My Career Path/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /See How It Works/i })).toBeInTheDocument()
    expect(screen.getByText(/Turn Your Potential Into a Clear Career Direction/i)).toBeInTheDocument()
    expect(screen.getByText(/STEP 1/i)).toBeInTheDocument()
    expect(screen.getByText(/STEP 4/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'AI Agent Developer' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Get Started for Free/i })).toBeInTheDocument()
  })

  it('validates registration form errors, password strength, toggle, and terms acceptance', async () => {
    const user = userEvent.setup()
    renderAt('/register')

    const passwordInput = screen.getByLabelText('Password')
    expect(passwordInput).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: /Show password/i }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    await user.type(passwordInput, 'Abcd1234!')
    expect(screen.getByText(/Password strength:/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(await screen.findByText(/Full name is required/i)).toBeInTheDocument()
    expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument()
    expect(
      screen.getByText(/You must accept the Terms of Service and Privacy Policy/i),
    ).toBeInTheDocument()
  })

  it('validates login form, supports Remember Me and links to Forgot Password', async () => {
    const user = userEvent.setup()
    renderAt('/login')

    expect(screen.getByText(/Welcome Back\./i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    )

    await user.click(screen.getByRole('button', { name: 'Sign In' }))
    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByText(/Password is required/i)).toBeInTheDocument()
  })

  it('renders forgot-password and reset-password recovery pages cleanly', async () => {
    const user = userEvent.setup()

    const { unmount: u1 } = renderAt('/forgot-password')
    expect(screen.getByText(/Reset your password/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Send Reset Link/i }))
    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument()
    u1()

    renderAt('/reset-password')
    expect(await screen.findByText(/No active password recovery session found/i)).toBeInTheDocument()
  })

  it('triggers Supabase Google OAuth from /login and /register cleanly', async () => {
    const user = userEvent.setup()
    expect(supabase).not.toBeNull()
    const oauthSpy = vi
      .spyOn(supabase!.auth, 'signInWithOAuth')
      .mockResolvedValue({ data: { provider: 'google', url: 'https://accounts.google.com/mock' }, error: null })

    const { unmount } = renderAt('/register')
    const regGoogleBtn = screen.getByRole('button', { name: /Continue with Google/i })
    expect(regGoogleBtn).toBeEnabled()
    await user.click(regGoogleBtn)
    expect(oauthSpy).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    })
    unmount()

    renderAt('/login')
    const loginGoogleBtn = screen.getByRole('button', { name: /Continue with Google/i })
    await user.click(loginGoogleBtn)
    expect(oauthSpy).toHaveBeenCalledTimes(2)
  })

  it('completes OAuth callback session exchange and redirects to onboarding cleanly', async () => {
    expect(supabase).not.toBeNull()
    vi.spyOn(supabase!.auth, 'getSession').mockResolvedValue({
      data: { session: { access_token: 'google-oauth-jwt' } as never },
      error: null,
    })
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/session')) {
        return new Response(
          JSON.stringify({
            id: 'u-google-1',
            email: 'oauth.student@gmail.com',
            full_name: 'OAuth Student',
            role: 'student',
            onboarding_completed: false,
            target_career_id: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    renderAt('/auth/callback?code=pkce-demo-code')
    expect(await screen.findByText(/Student Onboarding/i)).toBeInTheDocument()
  })

  it('handles OAuth callback error state cleanly at /auth/callback', async () => {
    renderAt('/auth/callback?error_description=access_denied')
    expect(await screen.findByText(/access_denied/i)).toBeInTheDocument()
  })

  it('redirects unauthenticated users from protected /dashboard and /onboarding to /login', async () => {
    const { unmount } = renderAt('/dashboard')
    expect(await screen.findByText(/Sign in to SKILLMAP X/i)).toBeInTheDocument()
    unmount()

    renderAt('/onboarding')
    expect(await screen.findByText(/Sign in to SKILLMAP X/i)).toBeInTheDocument()
  })

  it('walks through 6-step onboarding without losing state across back/forward steps', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(TEST_TOKEN_STORAGE_KEY, 'valid-test-jwt')
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/auth/session')) {
        return new Response(
          JSON.stringify({
            id: 'u-onboard',
            email: 'newstudent@test.edu',
            full_name: 'New Student',
            role: 'student',
            onboarding_completed: false,
            target_career_id: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/profiles/me/preferences')) {
        return new Response(
          JSON.stringify({
            id: 'p1',
            user_id: 'u-onboard',
            weekly_study_hours: 10,
            experience_level: 'Beginner',
            preferred_learning_methods: [],
            interests: [],
            career_goals: null,
            current_projects: [],
            existing_certifications: [],
            notification_settings: {},
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/careers')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'c1',
                slug: 'ai-engineer',
                title: 'AI Engineer',
                category: 'AI',
                description: 'AI engineering',
                assessment_requirements: [],
                portfolio_suggestions: [],
                is_seeded: true,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/skills')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({}), { status: 200 })
    })

    renderAt('/onboarding')
    expect(
      await screen.findByRole('heading', { name: /1\. Personal Information/i }),
    ).toBeInTheDocument()
    const collegeInput = screen.getByPlaceholderText(/National Institute of Technology/i)
    await user.type(collegeInput, 'IIT Madras')

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: /2\. Technical Background/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByDisplayValue('IIT Madras')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: /3\. Career Interests/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: /4\. Career Goals/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: /5\. Learning Preferences/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Review Summary/i }))
    expect(screen.getByRole('heading', { name: /6\. Profile Summary/i })).toBeInTheDocument()
    expect(screen.getByText(/College: IIT Madras/i)).toBeInTheDocument()
  })

  it('renders authenticated Dashboard with verified readiness and AI career recommendations', async () => {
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
      if (url.includes('/profiles/me/recommendations')) {
        return new Response(
          JSON.stringify([
            {
              id: 'rec1',
              career_id: 'c1',
              career_name: 'AI Engineer',
              compatibility_score: 84,
              explanation: 'Matches Python and LLM systems interest.',
              recommended_skills: ['Python Programming', 'LLM Engineering'],
              roadmap_summary: 'Start with Python check.',
              is_ai_generated: true,
              created_at: new Date().toISOString(),
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/suggested-skills')) {
        return new Response(
          JSON.stringify({
            career_id: 'c1',
            career_title: 'AI Engineer',
            suggestions: [
              {
                skill_id: 'sk1',
                slug: 'mcp-tool-calling',
                skill_name: 'Model Context Protocol (MCP) & Tool Calling',
                category: 'Artificial Intelligence',
                difficulty: 'intermediate',
                career_relevance: 'Agentic AI tool use',
                demand_mentions: 5,
                demand_score: 95,
                imported_new: true,
                student_status: 'missing',
                verified_pct: 0,
                self_reported_pct: 0,
                recommended_action: 'Verify via Assessment',
                sample_postings: [],
              },
            ],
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
      expect(screen.getByText('84% fit')).toBeInTheDocument()
      expect(screen.getByText(/Model Context Protocol \(MCP\)/i)).toBeInTheDocument()
    })
  })
})
