import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { clsx } from 'clsx'
import { BrandLogo } from '@/components/BrandLogo'
import { LinkButton } from '@/components/ui'

const NAV_LINKS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
  { id: 'career-paths', label: 'Career Paths', href: '#career-paths' },
  { id: 'about', label: 'About', href: '#about' },
]

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [activeId, setActiveId] = useState('home')

  useEffect(() => {
    const ids = NAV_LINKS.map((l) => l.id)
    const onScroll = () => {
      const scrollY = window.scrollY + 140
      let current = 'home'
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.offsetTop <= scrollY) {
          current = id
        }
      }
      setActiveId(current)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className="sticky top-0 z-40 border-b border-[#1C2947] bg-[#060B18]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <a href="#home" className="shrink-0" onClick={() => setActiveId('home')}>
          <BrandLogo size="md" />
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Landing navigation">
          {NAV_LINKS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              onClick={() => setActiveId(item.id)}
              className={clsx(
                'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                activeId === item.id
                  ? 'bg-[#111B33] text-white ring-1 ring-[#26365D]'
                  : 'text-slate-300 hover:bg-[#0C1427] hover:text-white',
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            to="/login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#0C1427] hover:text-white"
          >
            Sign In
          </Link>
          <LinkButton to="/register" className="px-4 py-2 text-sm">
            Get Started
          </LinkButton>
        </div>

        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation drawer' : 'Open navigation drawer'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg border border-[#24345A] bg-[#0C1427] p-2 text-slate-200 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#1C2947] bg-[#091021] px-4 py-4 md:hidden">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => {
                  setActiveId(item.id)
                  setMobileOpen(false)
                }}
                className={clsx(
                  'rounded-lg px-3 py-2.5 text-sm font-medium',
                  activeId === item.id
                    ? 'bg-[#121D36] text-white'
                    : 'text-slate-300 hover:bg-[#0E172E] hover:text-white',
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#1C2947] pt-4">
            <LinkButton
              to="/login"
              variant="secondary"
              className="w-full"
              onClick={() => setMobileOpen(false)}
            >
              Sign In
            </LinkButton>
            <LinkButton to="/register" className="w-full" onClick={() => setMobileOpen(false)}>
              Get Started
            </LinkButton>
          </div>
        </div>
      )}
    </header>
  )
}
