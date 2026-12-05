export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4
  label: string
  colorClass: string
} {
  if (!password) return { score: 0, label: 'Enter password', colorClass: 'bg-slate-700' }
  let score = 0
  if (password.length >= 8) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1
  const map: Record<number, { label: string; colorClass: string }> = {
    0: { label: 'Too short', colorClass: 'bg-rose-500' },
    1: { label: 'Weak', colorClass: 'bg-rose-500' },
    2: { label: 'Fair', colorClass: 'bg-amber-400' },
    3: { label: 'Good', colorClass: 'bg-blue-500' },
    4: { label: 'Strong', colorClass: 'bg-cyan-400' },
  }
  return { score: score as 0 | 1 | 2 | 3 | 4, ...map[score] }
}
