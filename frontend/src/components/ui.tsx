import React, { useState } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import { clsx } from 'clsx'
import { evaluatePasswordStrength } from '@/lib/passwordStrength'

export function SurfaceCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={clsx(
        'rounded-xl border border-[#1C2947] bg-[#0C1427] p-5 shadow-panel transition-colors',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode
  variant?: 'neutral' | 'cyan' | 'blue' | 'violet' | 'emerald' | 'amber' | 'rose'
  className?: string
}) {
  const styles: Record<string, string> = {
    neutral: 'border-[#26365D] bg-[#121D36] text-slate-300',
    cyan: 'border-cyan-400/30 bg-cyan-500/10 text-cyan-300',
    blue: 'border-blue-400/30 bg-blue-500/10 text-blue-300',
    violet: 'border-violet-400/35 bg-violet-500/15 text-violet-200',
    emerald: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
    amber: 'border-amber-400/30 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-400/30 bg-rose-500/10 text-rose-300',
  }
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-medium',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'light'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-violet-600 to-blue-600 text-white font-semibold shadow-sm hover:from-violet-500 hover:to-blue-500 active:from-violet-700 active:to-blue-700',
  secondary:
    'bg-[#111B33] text-slate-100 border border-[#26365D] font-medium hover:border-blue-400/50 hover:bg-[#172342]',
  ghost: 'text-slate-300 font-medium hover:text-white hover:bg-[#121D36]',
  danger: 'bg-rose-500/10 text-rose-300 border border-rose-500/30 font-medium hover:bg-rose-500/20',
  light: 'bg-white text-slate-900 font-semibold hover:bg-slate-100 shadow-sm',
}

const BUTTON_BASE =
  'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50'

export function Button({
  children,
  variant = 'primary',
  className,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
}) {
  return (
    <button
      disabled={disabled}
      className={clsx(BUTTON_BASE, BUTTON_VARIANTS[variant], className)}
      {...props}
    >
      {children}
    </button>
  )
}

export function LinkButton({
  children,
  variant = 'primary',
  className,
  ...props
}: LinkProps & {
  variant?: ButtonVariant
  className?: string
}) {
  return (
    <Link className={clsx(BUTTON_BASE, BUTTON_VARIANTS[variant], className)} {...props}>
      {children}
    </Link>
  )
}

export function GoogleAuthButton({
  isLoading = false,
  disabled = false,
  onClick,
  label = 'Continue with Google',
}: {
  isLoading?: boolean
  disabled?: boolean
  onClick: () => void
  label?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isLoading}
      className={clsx(
        BUTTON_BASE,
        'min-h-[42px] w-full border border-[#24345A] bg-[#070D1D] font-medium text-slate-100 hover:border-blue-400/50 hover:bg-[#0E1730]',
      )}
    >
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.21-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28a12 12 0 0 0 0 10.76l4-3.1Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
        />
      </svg>
      <span>{isLoading ? 'Redirecting to Google...' : label}</span>
    </button>
  )
}

export function PasswordField({
  id,
  label,
  error,
  placeholder = '••••••••',
  autoComplete,
  inputProps,
}: {
  id: string
  label: string
  error?: string
  placeholder?: string
  autoComplete?: string
  inputProps: React.InputHTMLAttributes<HTMLInputElement>
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
          className={clsx(
            'w-full rounded-lg border border-[#24345A] bg-[#070D1D] py-2.5 pl-3.5 pr-10 text-sm text-white placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:outline-none',
            inputProps.className,
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-200"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-rose-400">
          {error}
        </p>
      )}
    </div>
  )
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { score, label, colorClass } = evaluatePasswordStrength(password)
  if (!password) return null
  return (
    <div className="mt-2 space-y-1">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={clsx(
              'h-1 rounded-full transition-colors',
              score >= level ? colorClass : 'bg-[#1C2947]',
            )}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Password strength: {label}</span>
        <span>8+ chars, mixed case &amp; numbers</span>
      </div>
    </div>
  )
}

export function LoadingState({ label = 'Loading SkillMap X workspace...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#1C2947] bg-[#0C1427] py-14 text-slate-400">
      <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
      <p className="text-xs font-medium">{label}</p>
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-rose-200 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <p className="text-sm">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#24345A] bg-[#091021] px-6 py-10 text-center">
      <Sparkles className="h-6 w-6 text-violet-400" />
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      <p className="max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
      {action}
    </div>
  )
}

export function SuccessNotice({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
      <span>{message}</span>
    </div>
  )
}
