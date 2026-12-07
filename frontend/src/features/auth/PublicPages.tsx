import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Compass, Sparkles, TrendingUp } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import {
  Badge,
  Button,
  ErrorState,
  GoogleAuthButton,
  LinkButton,
  PasswordField,
  PasswordStrengthMeter,
  SuccessNotice,
  SurfaceCard,
} from '@/components/ui'
import { apiRequest, TEST_TOKEN_STORAGE_KEY } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import { supabase } from '@/lib/supabase'

export { LandingPage } from './LandingPage'

const REMEMBER_EMAIL_KEY = 'skillmap_x_remember_email'

async function startGoogleOAuth(
  setServerError: (msg: string | null) => void,
  setGoogleLoading: (loading: boolean) => void,
) {
  setServerError(null)
  if (!supabase) {
    setServerError(
      'Supabase Auth is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing).',
    )
    return
  }
  setGoogleLoading(true)
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      setServerError(error.message)
      setGoogleLoading(false)
    }
  } catch (err) {
    setServerError(err instanceof Error ? err.message : 'Unable to start Google sign-in.')
    setGoogleLoading(false)
  }
}

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Terms of Service and Privacy Policy',
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
})

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

function AuthLeftPanel({
  headline,
  subtitle,
}: {
  headline: string
  subtitle: string
}) {
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden rounded-2xl border border-[#1C2947] bg-gradient-to-br from-[#0B1224] via-[#091021] to-[#0E1833] p-8 lg:flex">
      <div className="bg-grid-midnight pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
      <div className="relative z-10 space-y-8">
        <Link to="/">
          <BrandLogo size="lg" />
        </Link>

        <div className="space-y-3">
          <Badge variant="cyan">AI Career Intelligence</Badge>
          <p className="text-3xl font-bold tracking-tight text-white">{headline}</p>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">{subtitle}</p>
        </div>

        {/* Minimal skill-network card */}
        <div className="rounded-xl border border-[#24345A] bg-[#070D1D]/90 p-5">
          <svg viewBox="0 0 340 120" className="h-28 w-full" fill="none" aria-hidden="true">
            <path d="M24 92L108 56L194 74L296 26" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M24 34L108 56" stroke="#7C3AED" strokeWidth="1.8" strokeDasharray="4 4" />
            <path d="M194 74L276 96" stroke="#26365D" strokeWidth="1.6" />
            <circle cx="24" cy="92" r="5" fill="#7C3AED" />
            <circle cx="24" cy="34" r="4" fill="#60A5FA" />
            <circle cx="108" cy="56" r="6" fill="#3B82F6" />
            <circle cx="194" cy="74" r="5" fill="#8B5CF6" />
            <circle cx="296" cy="26" r="7" fill="#22D3EE" />
            <circle cx="276" cy="96" r="4" fill="#475569" />
          </svg>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>Prerequisite Skill Graph</span>
            <span className="text-cyan-300">Verified Readiness Track</span>
          </div>
        </div>

        <ul className="space-y-3.5 text-sm text-slate-200">
          <li className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-400/30 bg-violet-500/10 text-violet-300">
              <Compass className="h-4 w-4" />
            </span>
            <span>Personalized career guidance</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-400/30 bg-blue-500/10 text-blue-300">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>AI-powered skill intelligence</span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
              <TrendingUp className="h-4 w-4" />
            </span>
            <span>Continuous learning progress</span>
          </li>
        </ul>
      </div>

      <div className="relative z-10 border-t border-[#1C2947] pt-4 text-xs text-slate-400">
        SKILLMAP X — Discover Your Skills. Map Your Future.
      </div>
    </div>
  )
}

export function LoginPage() {
  const { isAuthenticated, isSupabaseReady, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY)),
  )

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '',
      password: '',
    },
  })

  if (isAuthenticated) {
    return <Navigate to={profile?.onboarding_completed ? '/dashboard' : '/onboarding'} replace />
  }

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError(null)
    if (!supabase) {
      setServerError(
        'Supabase Auth is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing).',
      )
      return
    }
    if (rememberMe) {
      window.localStorage.setItem(REMEMBER_EMAIL_KEY, values.email)
    } else {
      window.localStorage.removeItem(REMEMBER_EMAIL_KEY)
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })
    if (error) {
      setServerError(error.message)
      return
    }
    if (data.session) {
      const latest = await refreshProfile()
      navigate(latest?.onboarding_completed ? '/dashboard' : '/onboarding')
    }
  }

  return (
    <main className="min-h-dvh bg-[#060B18] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2 lg:items-stretch">
        <AuthLeftPanel
          headline="Welcome Back."
          subtitle="Continue discovering your potential and building your career."
        />

        <div className="flex items-center justify-center">
          <SurfaceCard className="w-full max-w-md space-y-5 border-[#24345A] bg-[#0B1224] p-6 sm:p-8">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Link to="/" className="text-xs font-medium text-cyan-300 hover:underline">
                  ← Back to Home
                </Link>
                <div className="lg:hidden">
                  <BrandLogo size="sm" showWordmark={false} />
                </div>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Sign in to SKILLMAP X</h1>
              <p className="text-sm text-slate-400">
                Access your verified skill profile, assessments, and roadmap.
              </p>
            </div>

            {!isSupabaseReady && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                Supabase environment variables are not configured yet (`VITE_SUPABASE_URL` /
                `VITE_SUPABASE_ANON_KEY`).
              </div>
            )}

            {serverError && <ErrorState message={serverError} />}

            <div className="space-y-4">
              <GoogleAuthButton
                onClick={() => void startGoogleOAuth(setServerError, setGoogleLoading)}
                isLoading={googleLoading}
                disabled={!isSupabaseReady || isSubmitting}
              />

              <div className="relative flex items-center py-1">
                <div className="w-full border-t border-[#1C2947]" />
                <span className="shrink-0 bg-[#0B1224] px-3 text-[11px] uppercase tracking-wider text-slate-400">
                  or continue with email
                </span>
                <div className="w-full border-t border-[#1C2947]" />
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  placeholder="student@university.edu"
                />
                {errors.email && <p className="mt-1.5 text-xs text-rose-400">{errors.email.message}</p>}
              </div>

              <PasswordField
                id="login-pass"
                label="Password"
                autoComplete="current-password"
                error={errors.password?.message}
                inputProps={register('password')}
              />

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#24345A] bg-[#070D1D] text-violet-600 focus:ring-blue-500"
                  />
                  <span>Remember me</span>
                </label>
                <Link to="/forgot-password" className="font-medium text-cyan-300 hover:underline">
                  Forgot password?
                </Link>
              </div>

              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <p className="text-center text-xs text-slate-400">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="font-medium text-cyan-300 underline underline-offset-2">
                Create an account
              </Link>
            </p>
          </SurfaceCard>
        </div>
      </div>
    </main>
  )
}

export function RegisterPage() {
  const { isAuthenticated, isSupabaseReady, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [googleLoading, setGoogleLoading] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { acceptTerms: false },
  })

  const passwordValue = watch('password', '')

  if (isAuthenticated) {
    return <Navigate to={profile?.onboarding_completed ? '/dashboard' : '/onboarding'} replace />
  }

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError(null)
    if (!supabase) {
      setServerError(
        'Supabase Auth is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing).',
      )
      return
    }
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: values.fullName,
          email: values.email,
          password: values.password,
        }),
      })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Account creation failed.')
      return
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })
    if (error || !data.session) {
      setServerError(error?.message || 'Account created. Please sign in to continue.')
      return
    }
    await refreshProfile()
    navigate('/onboarding')
  }

  return (
    <main className="min-h-dvh bg-[#060B18] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2 lg:items-stretch">
        <AuthLeftPanel
          headline="Start Mapping Your Future."
          subtitle="Create your SkillMap X account and discover a smarter way to build your career."
        />

        <div className="flex items-center justify-center">
          <SurfaceCard className="w-full max-w-md space-y-5 border-[#24345A] bg-[#0B1224] p-6 sm:p-8">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Link to="/" className="text-xs font-medium text-cyan-300 hover:underline">
                  ← Back to Home
                </Link>
                <div className="lg:hidden">
                  <BrandLogo size="sm" showWordmark={false} />
                </div>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Start Mapping Your Future.
              </h1>
              <p className="text-sm text-slate-400">
                Create your SkillMap X account and discover a smarter way to build your career.
              </p>
            </div>

            {!isSupabaseReady && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                Supabase environment variables are not configured yet (`VITE_SUPABASE_URL` /
                `VITE_SUPABASE_ANON_KEY`).
              </div>
            )}

            {serverError && <ErrorState message={serverError} />}

            <div className="space-y-4">
              <GoogleAuthButton
                onClick={() => void startGoogleOAuth(setServerError, setGoogleLoading)}
                isLoading={googleLoading}
                disabled={!isSupabaseReady || isSubmitting}
              />

              <div className="relative flex items-center py-1">
                <div className="w-full border-t border-[#1C2947]" />
                <span className="shrink-0 bg-[#0B1224] px-3 text-[11px] uppercase tracking-wider text-slate-400">
                  or create with email
                </span>
                <div className="w-full border-t border-[#1C2947]" />
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Full name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  {...register('fullName')}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  placeholder="Aarav Sharma"
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-xs text-rose-400">{errors.fullName.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Email address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  placeholder="student@university.edu"
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs text-rose-400">{errors.email.message}</p>
                )}
              </div>

              <div>
                <PasswordField
                  id="reg-pass"
                  label="Password"
                  autoComplete="new-password"
                  error={errors.password?.message}
                  inputProps={register('password')}
                />
                <PasswordStrengthMeter password={passwordValue} />
              </div>

              <PasswordField
                id="reg-confirm"
                label="Confirm password"
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                inputProps={register('confirmPassword')}
              />

              <div>
                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
                  <input
                    id="reg-terms"
                    type="checkbox"
                    {...register('acceptTerms')}
                    className="mt-0.5 h-4 w-4 rounded border-[#24345A] bg-[#070D1D] text-violet-600 focus:ring-blue-500"
                  />
                  <span>
                    I agree to the SKILLMAP X{' '}
                    <Link to="/" className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/" className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {errors.acceptTerms && (
                  <p className="mt-1.5 text-xs text-rose-400">{errors.acceptTerms.message}</p>
                )}
              </div>

              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Creating Account...' : 'Create Account'}
              </Button>
            </form>

            <p className="text-center text-xs text-slate-400">
              Already registered?{' '}
              <Link to="/login" className="font-medium text-cyan-300 underline underline-offset-2">
                Sign in
              </Link>
            </p>
          </SurfaceCard>
        </div>
      </div>
    </main>
  )
}

export function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null)
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  })

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    setServerError(null)
    if (!supabase) {
      setServerError('Supabase Auth must be configured to send password recovery emails.')
      return
    }
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) {
      setServerError(error.message)
      return
    }
    setSubmittedEmail(values.email)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#060B18] px-4 py-12">
      <SurfaceCard className="w-full max-w-md space-y-5 border-[#24345A] bg-[#0B1224] p-6 sm:p-8">
        <div className="space-y-2">
          <Link to="/login" className="text-xs font-medium text-cyan-300 hover:underline">
            ← Back to Sign In
          </Link>
          <BrandLogo size="sm" />
          <h1 className="pt-1 text-2xl font-bold tracking-tight text-white">Reset your password</h1>
          <p className="text-sm text-slate-400">
            Enter your account email and we&apos;ll send a secure recovery link.
          </p>
        </div>

        {serverError && <ErrorState message={serverError} />}

        {submittedEmail ? (
          <div className="space-y-4">
            <SuccessNotice
              message={`If an account exists for ${submittedEmail}, password reset instructions have been sent. Check your inbox and spam folder.`}
            />
            <LinkButton to="/login" variant="secondary" className="w-full">
              Return to Sign In
            </LinkButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                {...register('email')}
                className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                placeholder="student@university.edu"
              />
              {errors.email && (
                <p className="mt-1.5 text-xs text-rose-400">{errors.email.message}</p>
              )}
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Sending Reset Link...' : 'Send Reset Link'}
            </Button>
          </form>
        )}
      </SurfaceCard>
    </main>
  )
}

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [hasRecoverySession, setHasRecoverySession] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [serverError, setServerError] = useState<string | null>(null)
  const [updatedOk, setUpdatedOk] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
  })

  const passwordValue = watch('password', '')

  useEffect(() => {
    let mounted = true
    async function inspectRecovery() {
      if (!supabase) {
        if (mounted) {
          setHasRecoverySession(false)
          setCheckingSession(false)
        }
        return
      }
      const { data } = await supabase.auth.getSession()
      if (mounted && data.session) {
        setHasRecoverySession(true)
      }
      if (mounted) setCheckingSession(false)
    }
    void inspectRecovery()

    if (!supabase) return
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || Boolean(session)) {
        setHasRecoverySession(true)
        setCheckingSession(false)
      }
    })
    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    setServerError(null)
    if (!supabase) {
      setServerError('Supabase Auth is not configured.')
      return
    }
    const { error } = await supabase.auth.updateUser({ password: values.password })
    if (error) {
      setServerError(error.message)
      return
    }
    setUpdatedOk(true)
    setTimeout(() => navigate('/onboarding'), 1200)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#060B18] px-4 py-12">
      <SurfaceCard className="w-full max-w-md space-y-5 border-[#24345A] bg-[#0B1224] p-6 sm:p-8">
        <div className="space-y-2">
          <BrandLogo size="sm" />
          <h1 className="pt-1 text-2xl font-bold tracking-tight text-white">Choose a new password</h1>
          <p className="text-sm text-slate-400">
            Update your SKILLMAP X password with a strong combination.
          </p>
        </div>

        {serverError && <ErrorState message={serverError} />}
        {updatedOk && (
          <SuccessNotice message="Password updated securely. Redirecting to your workspace..." />
        )}

        {checkingSession ? (
          <p className="text-sm text-slate-400">Validating recovery session...</p>
        ) : !hasRecoverySession ? (
          <div className="space-y-4">
            <ErrorState message="No active password recovery session found. Open the reset link from your email or request a new one." />
            <LinkButton to="/forgot-password" variant="secondary" className="w-full">
              Request New Reset Link
            </LinkButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <PasswordField
                id="reset-pass"
                label="New password"
                autoComplete="new-password"
                error={errors.password?.message}
                inputProps={register('password')}
              />
              <PasswordStrengthMeter password={passwordValue} />
            </div>

            <PasswordField
              id="reset-confirm"
              label="Confirm new password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              inputProps={register('confirmPassword')}
            />

            <Button type="submit" disabled={isSubmitting || updatedOk} className="w-full">
              {isSubmitting ? 'Updating Password...' : 'Update Password'}
            </Button>
          </form>
        )}
      </SurfaceCard>
    </main>
  )
}

export function AuthCallbackPage() {
  const { refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [callbackError, setCallbackError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function finishOAuth() {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const oauthError =
        searchParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error')
      if (oauthError) {
        if (active) setCallbackError(oauthError)
        return
      }
      if (!supabase) {
        if (active) setCallbackError('Supabase Auth is not configured.')
        return
      }

      // Check existing session first because detectSessionInUrl / React StrictMode may have
      // already exchanged the PKCE code on mount.
      let { data } = await supabase.auth.getSession()
      const code = searchParams.get('code')
      if (!data.session && code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (error && !error.message.toLowerCase().includes('already')) {
          const retry = await supabase.auth.getSession()
          if (!retry.data.session) {
            if (active) setCallbackError(error.message)
            return
          }
          data = retry.data
        } else {
          data = (await supabase.auth.getSession()).data
        }
      }

      if (!data.session) {
        if (active) setCallbackError('No OAuth session returned. Please try signing in again.')
        return
      }

      window.localStorage.removeItem(TEST_TOKEN_STORAGE_KEY)
      const latest = await refreshProfile()
      if (!latest) {
        if (active) {
          setCallbackError('Signed in with Google, but failed to load your SKILLMAP X profile.')
        }
        return
      }
      if (active) {
        navigate(latest.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true })
      }
    }
    void finishOAuth()
    return () => {
      active = false
    }
  }, [navigate, refreshProfile, searchParams])

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#060B18] px-4 py-12">
      <SurfaceCard className="w-full max-w-md space-y-4 border-[#24345A] bg-[#0B1224] p-6 text-center sm:p-8">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>
        {callbackError ? (
          <div className="space-y-4 text-left">
            <ErrorState message={callbackError} />
            <LinkButton to="/login" variant="secondary" className="w-full">
              Return to Sign In
            </LinkButton>
          </div>
        ) : (
          <div className="space-y-2">
            <h1 className="text-lg font-semibold text-white">Completing sign-in...</h1>
            <p className="text-xs text-slate-400">
              Syncing your Supabase session and initializing your SKILLMAP X workspace.
            </p>
          </div>
        )}
      </SurfaceCard>
    </main>
  )
}
