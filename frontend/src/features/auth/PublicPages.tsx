import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, CheckCircle2, Cpu, GitBranch, ShieldCheck, Target } from 'lucide-react'
import { Badge, Button, ErrorState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { useAuth } from '@/lib/authContext'
import { supabase } from '@/lib/supabase'

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export function LandingPage() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100">
      <header className="border-b border-slate-400/15 bg-[#060B18]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 font-mono text-sm font-bold text-slate-950">
              SX
            </div>
            <span className="text-lg font-semibold tracking-tight text-white">SkillMap X</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 hover:text-white"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-slate-950 hover:from-cyan-400 hover:to-blue-500"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-3xl space-y-6">
          <Badge variant="cyan">AI Skill Intelligence & Career Execution Platform</Badge>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Know Your Skills. Prove Your Abilities.{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              Build Your Future.
            </span>
          </h1>
          <p className="text-lg text-slate-300">
            Stop guessing whether your coursework and side projects meet industry expectations.
            SkillMap X maps your verified abilities onto dependency-aware career graphs, runs
            practical assessments, and turns skill gaps into measurable readiness.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/register">
              <Button className="px-6 py-3 text-base">
                Create Student Account <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" className="px-6 py-3 text-base">
                Sign In to Workspace
              </Button>
            </Link>
          </div>
        </div>

        <section className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: GitBranch,
              title: 'Skill Dependency Graph',
              desc: 'Live DAG mapping prerequisites, mastered skills, developing abilities, and recommended next targets.',
            },
            {
              icon: Target,
              title: 'Practical Assessments',
              desc: 'Deterministic objective checks paired with rubric-grounded technical and coding evaluations.',
            },
            {
              icon: ShieldCheck,
              title: 'Evidence-Backed Readiness',
              desc: 'Transparent weighted readiness score separating self-reported claims from verified proof.',
            },
            {
              icon: Cpu,
              title: 'Coordinated AI Agents',
              desc: 'Resume analysis, adaptive learning missions, project specs, and grounded career guidance.',
            },
          ].map((f) => {
            const Icon = f.icon
            return (
              <SurfaceCard key={f.title} className="space-y-3">
                <div className="inline-flex rounded-lg border border-cyan-500/20 bg-cyan-500/10 p-2 text-cyan-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-white">{f.title}</h2>
                <p className="text-sm text-slate-400">{f.desc}</p>
              </SurfaceCard>
            )
          })}
        </section>

        <SurfaceCard className="mt-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Deterministic Calculations + Transparent Provenance
            </div>
            <p className="text-sm text-slate-400">
              AI generates questions, plans, and explanations — while backend engines compute all
              numerical readiness scores and verify evidence isolation.
            </p>
          </div>
          <Link to="/register">
            <Button variant="secondary">Start Assessment Flow</Button>
          </Link>
        </SurfaceCard>
      </main>
    </div>
  )
}

export function RegisterPage() {
  const { isAuthenticated, isSupabaseReady } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  })

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError(null)
    setSuccessMsg(null)
    if (!supabase) {
      setServerError(
        'Supabase Auth is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing). Add credentials in frontend/.env.',
      )
      return
    }
    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { full_name: values.fullName } },
    })
    if (error) {
      setServerError(error.message)
      return
    }
    setSuccessMsg(
      'Registration submitted. Check your inbox to verify your email address, then log in.',
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060B18] px-4 py-12">
      <SurfaceCard className="w-full max-w-md space-y-5">
        <div>
          <Link to="/" className="text-xs font-medium text-cyan-400 hover:underline">
            ← Back to SkillMap X
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-white">Create Student Account</h1>
          <p className="text-sm text-slate-400">
            Start mapping your verified competencies and career readiness.
          </p>
        </div>

        {!isSupabaseReady && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Supabase environment variables are not configured yet. Configure `VITE_SUPABASE_URL`
            and `VITE_SUPABASE_ANON_KEY` for cloud registration.
          </div>
        )}

        {serverError && <ErrorState message={serverError} />}
        {successMsg && <SuccessNotice message={successMsg} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reg-name" className="mb-1 block text-xs font-medium text-slate-300">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              {...register('fullName')}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="Aarav Sharma"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-400">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              {...register('email')}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="student@university.edu"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-pass" className="mb-1 block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              id="reg-pass"
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1 block text-xs font-medium text-slate-300">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              {...register('confirmPassword')}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-400">{errors.confirmPassword.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="text-cyan-400 hover:underline">
            Sign in
          </Link>
        </p>
      </SurfaceCard>
    </div>
  )
}

export function LoginPage() {
  const { isAuthenticated, isSupabaseReady, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  })

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError(null)
    setRecoveryNotice(null)
    if (!supabase) {
      setServerError(
        'Supabase Auth is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing). Add credentials in frontend/.env.',
      )
      return
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })
    if (error) {
      setServerError(error.message)
      return
    }
    await refreshProfile()
    navigate('/dashboard')
  }

  const handlePasswordRecovery = async () => {
    setServerError(null)
    setRecoveryNotice(null)
    const email = getValues('email')
    if (!email) {
      setServerError('Enter your email address above first to send a password reset link.')
      return
    }
    if (!supabase) {
      setServerError('Supabase Auth must be configured to send password recovery emails.')
      return
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) {
      setServerError(error.message)
      return
    }
    setRecoveryNotice(`Password recovery instructions sent to ${email}.`)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060B18] px-4 py-12">
      <SurfaceCard className="w-full max-w-md space-y-5">
        <div>
          <Link to="/" className="text-xs font-medium text-cyan-400 hover:underline">
            ← Back to SkillMap X
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-white">Sign in to SkillMap X</h1>
          <p className="text-sm text-slate-400">Access your skill graph, assessments, and plans.</p>
        </div>

        {!isSupabaseReady && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Supabase Auth is not configured yet (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`).
          </div>
        )}

        {serverError && <ErrorState message={serverError} />}
        {recoveryNotice && <SuccessNotice message={recoveryNotice} />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              {...register('email')}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="student@university.edu"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="login-pass" className="mb-1 block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              id="login-pass"
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePasswordRecovery}
              className="text-xs text-cyan-400 hover:underline"
            >
              Forgot password?
            </button>
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="text-center text-xs text-slate-400">
          New to SkillMap X?{' '}
          <Link to="/register" className="text-cyan-400 hover:underline">
            Create an account
          </Link>
        </p>
      </SurfaceCard>
    </div>
  )
}
