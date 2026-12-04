import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Compass,
  FileSpreadsheet,
  FolderGit2,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldCheck,
  Target,
  UserCheck,
  X,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useAuth } from '@/lib/authContext'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/careers', label: 'Career Explorer', icon: Compass },
  { to: '/careers/compare', label: 'Compare Careers', icon: Scale },
  { to: '/skill-map', label: 'Skill Map', icon: GitBranch },
  { to: '/assessments', label: 'Assessments', icon: Target },
  { to: '/learning', label: 'Learning Plan', icon: BookOpen },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/report', label: 'Career Report', icon: FileSpreadsheet },
  { to: '/profile', label: 'Profile & Resume', icon: UserCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
]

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

  const handleLogout = async () => {
    await signOut()
    navigate('/login')
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link to="/dashboard" className="flex items-center gap-2.5 px-3 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 font-mono text-sm font-bold text-slate-950">
            SX
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">SkillMap X</div>
            <div className="text-[11px] text-cyan-400">Career Intelligence</div>
          </div>
        </Link>

        <nav className="mt-2 space-y-1 px-2" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'border border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
          {profile?.role === 'admin' && (
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                clsx(
                  'mt-3 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'border border-violet-500/30 bg-violet-500/10 text-violet-300'
                    : 'text-violet-300/80 hover:bg-violet-500/10 hover:text-violet-200',
                )
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Console</span>
            </NavLink>
          )}
        </nav>
      </div>

      <div className="border-t border-slate-400/15 p-3">
        <div className="mb-2 px-2">
          <div className="truncate text-xs font-medium text-slate-200">
            {profile?.full_name || 'Student'}
          </div>
          <div className="truncate text-[11px] text-slate-400">{profile?.email}</div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-400/15 bg-[#090F20] lg:block">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/80"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-slate-400/15 bg-[#090F20]">
            <button
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-400/15 bg-[#060B18]/90 px-4 py-3.5 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-400/20 p-1.5 text-slate-300 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white sm:text-xl">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-slate-400 sm:text-sm">{subtitle}</p>}
            </div>
          </div>
          <Link
            to="/onboarding"
            className="hidden rounded-lg border border-slate-400/20 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/40 hover:text-cyan-300 sm:inline-flex"
          >
            Update Onboarding
          </Link>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  )
}
