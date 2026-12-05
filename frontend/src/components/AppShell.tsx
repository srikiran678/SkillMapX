import React, { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Command,
  Compass,
  FileSpreadsheet,
  FolderGit2,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Target,
  UserCheck,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'
import { BrandLogo } from '@/components/BrandLogo'
import { useAuth } from '@/lib/authContext'

const NAV_GROUPS = [
  {
    heading: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, hint: 'Overview & readiness' },
      { to: '/careers', label: 'Career Explorer', icon: Compass, hint: 'Browse target roles' },
      { to: '/careers/compare', label: 'Compare Roles', icon: Scale, hint: 'Side-by-side diff' },
      { to: '/skill-map', label: 'Skill Graph', icon: GitBranch, hint: 'Prerequisite DAG' },
    ],
  },
  {
    heading: 'Execution',
    items: [
      { to: '/assessments', label: 'Assessments', icon: Target, hint: 'Practical skill checks' },
      { to: '/learning', label: 'Learning Plan', icon: BookOpen, hint: 'Adaptive missions' },
      { to: '/projects', label: 'Projects', icon: FolderGit2, hint: 'Proof-of-work specs' },
    ],
  },
  {
    heading: 'Telemetry & Account',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3, hint: 'Readiness history' },
      { to: '/report', label: 'Career Report', icon: FileSpreadsheet, hint: 'Verification matrix' },
      { to: '/profile', label: 'Profile & Resume', icon: UserCheck, hint: 'Evidence & CV' },
      { to: '/settings', label: 'Settings', icon: Settings, hint: 'Preferences' },
    ],
  },
]

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState('')

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
        setPaletteQuery('')
      } else if (e.key === 'Escape') {
        setPaletteOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const filteredCommands = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase()
    if (!q) return ALL_NAV_ITEMS
    return ALL_NAV_ITEMS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q),
    )
  }, [paletteQuery])

  const handleLogout = async () => {
    await signOut()
    navigate('/login')
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="overflow-y-auto">
        <Link
          to="/dashboard"
          className="flex items-center justify-between border-b border-[#1C2947] px-4 py-3.5"
        >
          <BrandLogo size="sm" />
        </Link>

        <nav className="space-y-5 px-2.5 py-4" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <div className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-400">
                {group.heading}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        clsx(
                          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150',
                          isActive
                            ? 'bg-gradient-to-r from-violet-600/20 to-blue-600/15 text-white ring-1 ring-violet-500/35'
                            : 'text-slate-400 hover:bg-[#111B33] hover:text-slate-100',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={clsx(
                              'h-4 w-4 shrink-0',
                              isActive ? 'text-cyan-400' : 'text-slate-400',
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}

          {profile?.role === 'admin' && (
            <div className="pt-1">
              <div className="mb-1.5 px-2.5 font-mono text-[10px] font-medium text-slate-400">
                // admin
              </div>
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-[#161B22] text-amber-300 ring-1 ring-amber-500/30'
                      : 'text-amber-300/80 hover:bg-[#141820] hover:text-amber-200',
                  )
                }
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Admin Console</span>
              </NavLink>
            </div>
          )}
        </nav>
      </div>

      <div className="border-t border-[#1C2947] bg-[#080F20] p-3">
        <div className="mb-2 flex items-center gap-2.5 px-1.5">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600/30 to-blue-600/30 text-xs font-semibold text-cyan-300 ring-1 ring-violet-500/30">
            {(profile?.full_name || 'S').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-100">
              {profile?.full_name || 'Student'}
            </div>
            <div className="truncate text-[11px] text-slate-400">{profile?.email}</div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-dvh flex-col bg-[#060B18] text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-[#1C2947] bg-[#091021] lg:block">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/80"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-[#1C2947] bg-[#091021]">
            <button
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 rounded-md p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-[236px]">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#1C2947] bg-[#060B18]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#24345A] bg-[#0C1427] p-1.5 text-slate-300 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-balance text-base font-semibold tracking-tight text-white sm:text-lg">
                {title}
              </h1>
              {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true)
                setPaletteQuery('')
              }}
              className="hidden items-center gap-2 rounded-lg border border-[#24345A] bg-[#0C1427] px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:border-blue-400/50 hover:text-slate-100 sm:inline-flex"
            >
              <Command className="h-3.5 w-3.5 text-blue-400" />
              <span>Quick Jump</span>
              <kbd className="rounded bg-[#14203B] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                Ctrl+K
              </kbd>
            </button>

            <Link
              to="/onboarding"
              className="hidden rounded-lg border border-[#24345A] bg-[#0C1427] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white sm:inline-flex"
            >
              Update Onboarding
            </Link>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>

        <footer className="border-t border-[#1C2947] bg-[#080F20] px-4 py-2.5 text-xs text-slate-400 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <span className="size-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
                SKILLMAP X Career Intelligence
              </span>
              <span className="hidden text-slate-400 sm:inline">
                Powered by Gemini &amp; Deterministic Scoring
              </span>
            </div>
            <span className="text-slate-400">Press Ctrl+K to navigate</span>
          </div>
        </footer>
      </div>

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      {paletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick workspace navigation"
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 px-4 pt-24 backdrop-blur-sm"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-[#2C3E66] bg-[#0C1427] shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[#1C2947] px-3.5 py-3">
              <Search className="h-4 w-4 text-blue-400" aria-hidden="true" />
              <input
                autoFocus
                aria-label="Jump to workspace page"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Jump to Skill Graph, Assessments, Career Explorer, Report..."
                className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close quick jump"
                onClick={() => setPaletteOpen(false)}
                className="rounded border border-[#26365D] px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {filteredCommands.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-400">
                  No matching views found.
                </div>
              ) : (
                filteredCommands.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        setPaletteOpen(false)
                        navigate(item.to)
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-[#131F3A]"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-xs text-slate-400">{item.hint}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
