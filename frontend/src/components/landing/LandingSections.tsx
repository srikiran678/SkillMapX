import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Compass,
  FolderGit2,
  GitBranch,
  Layers,
  Map,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { Badge, LinkButton, SurfaceCard } from '@/components/ui'

const TRUST_PILLARS = [
  {
    icon: UserCheck,
    title: 'Understand Yourself',
    description: 'Discover strengths, weaknesses and current technical capabilities.',
  },
  {
    icon: Compass,
    title: 'Discover Opportunities',
    description: 'Identify career paths aligned with your skills and interests.',
  },
  {
    icon: Target,
    title: 'Close Skill Gaps',
    description: 'Understand exactly what you need to learn.',
  },
  {
    icon: Map,
    title: 'Build Your Future',
    description: 'Follow an actionable, personalized learning roadmap.',
  },
]

const PLATFORM_FEATURES = [
  {
    icon: Target,
    title: 'AI Skill Assessment',
    description: 'Evaluate technical knowledge and identify strengths.',
  },
  {
    icon: Compass,
    title: 'Career Intelligence',
    description: 'Discover suitable career roles based on skills and interests.',
  },
  {
    icon: GitBranch,
    title: 'Skill Gap Analysis',
    description: 'Compare existing abilities with career requirements.',
  },
  {
    icon: Map,
    title: 'Personalized Roadmaps',
    description: 'Generate structured learning plans.',
  },
  {
    icon: FolderGit2,
    title: 'Project Recommendations',
    description: 'Suggest practical projects based on missing skills.',
  },
  {
    icon: Briefcase,
    title: 'Placement Readiness',
    description: 'Track interview preparation and career progress.',
  },
  {
    icon: Award,
    title: 'Certification Tracking',
    description: 'Organize completed and ongoing learning credentials.',
  },
  {
    icon: BarChart3,
    title: 'Progress Analytics',
    description: 'Visualize skill development over time.',
  },
]

const HOW_IT_WORKS_STEPS = [
  {
    step: 'STEP 1',
    title: 'CREATE YOUR PROFILE',
    description: 'Students provide educational background, interests and experience.',
  },
  {
    step: 'STEP 2',
    title: 'ASSESS YOUR SKILLS',
    description: 'Complete structured assessments to understand current abilities.',
  },
  {
    step: 'STEP 3',
    title: 'DISCOVER YOUR CAREER',
    description: 'Gemini analyzes profile and assessment information to recommend career pathways.',
  },
  {
    step: 'STEP 4',
    title: 'FOLLOW YOUR ROADMAP',
    description: 'Receive personalized learning recommendations and track progress.',
  },
]

const GEMINI_CAPABILITIES = [
  'Skill assessment interpretation',
  'Career recommendations',
  'Skill-gap identification',
  'Learning roadmap generation',
  'Personalized project suggestions',
  'Progress-based recommendations',
]

export function TrustAndValueSection() {
  return (
    <section id="about" className="scroll-mt-20 border-t border-[#1C2947] bg-[#060B18] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="cyan">Student Career Clarity</Badge>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Turn Your Potential Into a Clear Career Direction.
          </h2>
          <p className="mt-3 text-pretty text-base text-slate-300">
            Designed around verified evidence and structured progression so students always know
            where they stand and what to build next.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PILLARS.map((item) => {
            const Icon = item.icon
            return (
              <SurfaceCard
                key={item.title}
                className="flex flex-col gap-3 border-[#1C2947] bg-[#0B1224] transition-colors hover:border-violet-500/45"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/10 text-violet-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="text-sm leading-relaxed text-slate-300">{item.description}</p>
              </SurfaceCard>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function PlatformFeaturesSection() {
  return (
    <section id="features" className="scroll-mt-20 border-t border-[#1C2947] bg-[#080F20] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Badge variant="blue">Platform Capabilities</Badge>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Everything Required to Measure, Close Gaps, and Prove Readiness
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <SurfaceCard
                key={feat.title}
                className="group border-[#1C2947] bg-[#0C1427] transition-all hover:-translate-y-0.5 hover:border-blue-400/50"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/10 text-cyan-300 transition-colors group-hover:border-cyan-400/50 group-hover:bg-blue-500/20">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{feat.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{feat.description}</p>
              </SurfaceCard>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-t border-[#1C2947] bg-[#060B18] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="violet">Workflow</Badge>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
            How SKILLMAP X Works
          </h2>
          <p className="mt-3 text-base text-slate-300">
            Four structured stages from onboarding baseline to verified placement readiness.
          </p>
        </div>

        <div className="relative mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div
            className="pointer-events-none absolute left-12 right-12 top-8 hidden h-px bg-gradient-to-r from-violet-500/50 via-blue-500/50 to-cyan-400/50 lg:block"
            aria-hidden="true"
          />
          {HOW_IT_WORKS_STEPS.map((item, idx) => (
            <SurfaceCard
              key={item.step}
              className="relative z-10 flex flex-col justify-between border-[#1C2947] bg-[#0C1427]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-md border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-violet-200">
                    {item.step}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#24345A] bg-[#080E1E] font-mono text-xs font-semibold text-cyan-300">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold tracking-tight text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.description}</p>
              </div>
            </SurfaceCard>
          ))}
        </div>
      </div>
    </section>
  )
}

export function AiIntelligenceSection() {
  return (
    <section id="ai-intelligence" className="scroll-mt-20 border-t border-[#1C2947] bg-[#060B18] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <Badge variant="violet">Google Gemini Engine</Badge>
            <h2 className="text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
              An Intelligent Career Guide That Understands Your Potential.
            </h2>
            <p className="text-pretty text-base leading-relaxed text-slate-300">
              SKILLMAP X pairs Google Gemini structured reasoning with deterministic backend scoring
              — so AI guidance is transparent, actionable, and strictly separated from verified
              assessment scores.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {GEMINI_CAPABILITIES.map((cap) => (
                <div
                  key={cap}
                  className="flex items-center gap-2.5 rounded-lg border border-[#1C2947] bg-[#0C1427] px-3 py-2.5 text-sm text-slate-200"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-cyan-400" />
                  <span>{cap}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <SurfaceCard className="space-y-4 border-[#24345A] bg-[#0B1224] p-6 shadow-glow">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C2947] pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-cyan-400" />
                  <span>AI Analysis Interface Preview</span>
                </div>
                <Badge variant="cyan">Evidence vs Advisory</Badge>
              </div>

              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">
                    VERIFIED FACTS (DETERMINISTIC ENGINE)
                  </span>
                  <span className="font-mono text-xs text-cyan-200">Read-Only Proof</span>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                    Python Assessment Score: 86% (Verified)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                    Missing Prerequisite Detected: SQL &amp; PostgreSQL Indexing
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-violet-200">
                    GEMINI CAREER ADVISORY (RECOMMENDATION)
                  </span>
                  <span className="font-mono text-xs text-violet-300">Advisory Only</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-200">
                  Prioritize PostgreSQL query optimization and schema RLS before starting distributed
                  RAG labs. Completing those two milestones lifts your Backend &amp; AI readiness cleanly.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded bg-[#080E1E] px-2 py-0.5 text-[11px] text-slate-300">
                    Suggested Project: Cited Study Notes API
                  </span>
                  <span className="rounded bg-[#080E1E] px-2 py-0.5 text-[11px] text-slate-300">
                    Next Check: SQL Indexing
                  </span>
                </div>
              </div>
            </SurfaceCard>
          </div>
        </div>
      </div>
    </section>
  )
}

export function DashboardShowcaseSection() {
  return (
    <section id="dashboard-preview" className="scroll-mt-20 border-t border-[#1C2947] bg-[#080F20] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="blue">Workspace Preview</Badge>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Built for Clarity Across Every Semester
          </h2>
          <p className="mt-3 text-base text-slate-300">
            Track verified skills, technical distribution, career compatibility, and roadmap
            milestones in a clean, distraction-free workspace.
          </p>
        </div>

        {/* Clean light-neutral surface showcase card matching Stripe/Linear contrast */}
        <div className="surface-light mt-10 p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="text-xs font-semibold text-violet-700">
                ILLUSTRATIVE STUDENT WORKSPACE
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                Target Role: Full-Stack &amp; AI Engineer
              </h3>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              Sample preview data
            </span>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Overall Skill Profile</span>
                <TrendingUp className="h-4 w-4 text-violet-600" />
              </div>
              <div className="mt-2 text-3xl font-bold text-slate-900">76%</div>
              <p className="mt-1 text-xs text-slate-600">Weighted across 8 required competencies</p>
              <div className="mt-4 space-y-2 text-xs">
                <div>
                  <div className="flex justify-between text-slate-700">
                    <span>Backend &amp; APIs</span>
                    <span className="font-semibold">84%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-200">
                    <div className="h-full w-[84%] rounded-full bg-blue-600" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-slate-700">
                    <span>Frontend Engineering</span>
                    <span className="font-semibold">79%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-200">
                    <div className="h-full w-[79%] rounded-full bg-violet-600" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-slate-700">
                    <span>Cloud &amp; Testing</span>
                    <span className="font-semibold">58%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-200">
                    <div className="h-full w-[58%] rounded-full bg-cyan-600" />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Career Compatibility &amp; Gaps</span>
                <Layers className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <span className="font-semibold text-slate-900">Full-Stack Developer</span>
                  <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">88% match</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <span className="font-semibold text-slate-900">AI Engineer</span>
                  <span className="rounded bg-violet-50 px-2 py-0.5 font-semibold text-violet-700">82% match</span>
                </div>
              </div>
              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-700">Priority Skill Gaps</div>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                  <li>• Containerized CI/CD deployment pipeline</li>
                  <li>• Structured evaluation test suites</li>
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Active Roadmap &amp; Milestones</span>
                <CheckCircle2 className="h-4 w-4 text-cyan-600" />
              </div>
              <ul className="mt-3 space-y-2 text-xs">
                <li className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Completed: PostgreSQL schema &amp; joins check</span>
                </li>
                <li className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>Completed: TypeScript component architecture</span>
                </li>
                <li className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 font-medium text-violet-900">
                  Next: Containerize FastAPI worker with Docker
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function FinalCtaAndFooter() {
  const [modalDoc, setModalDoc] = useState<'privacy' | 'terms' | 'contact' | null>(null)

  useEffect(() => {
    if (!modalDoc) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalDoc(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalDoc])

  return (
    <>
      <section className="border-t border-[#1C2947] bg-[#060B18] py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#24345A] bg-gradient-to-b from-[#0E1833] to-[#091021] px-6 py-14 shadow-glow sm:px-12">
            <h2 className="text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Your Future Is Not a Guess.
              <br />
              Build a Map for It.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-slate-300">
              Start understanding your abilities and discover the career path that matches your
              potential.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <LinkButton to="/register" className="px-6 py-3 text-sm">
                Get Started for Free
              </LinkButton>
              <Link
                to="/login"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[#26365D] bg-[#0C1427] px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-blue-400/50 hover:text-white"
              >
                Already have an account? Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#1C2947] bg-[#050914] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <BrandLogo size="md" />
              <p className="max-w-md text-sm leading-relaxed text-slate-400">
                SKILLMAP X is an AI-powered career intelligence platform powered by Google Gemini
                to help students map skills, close gaps, and verify placement readiness.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Platform
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-400">
                <li>
                  <a href="#features" className="hover:text-white">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#career-paths" className="hover:text-white">
                    Career Paths
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-white">
                    About
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Legal &amp; Support
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-400">
                <li>
                  <button type="button" onClick={() => setModalDoc('contact')} className="hover:text-white">
                    Contact
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setModalDoc('privacy')} className="hover:text-white">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setModalDoc('terms')} className="hover:text-white">
                    Terms of Service
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-[#16213B] pt-6 text-xs text-slate-400">
            © {new Date().getFullYear()} SKILLMAP X. Discover Your Skills. Map Your Future.
          </div>
        </div>
      </footer>

      {modalDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-modal-title"
          onClick={() => setModalDoc(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#24345A] bg-[#0C1427] p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1C2947] pb-3">
              <h3 id="footer-modal-title" className="text-base font-semibold text-white">
                {modalDoc === 'privacy'
                  ? 'Privacy Policy'
                  : modalDoc === 'terms'
                    ? 'Terms of Service'
                    : 'Contact SKILLMAP X'}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalDoc(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-[#15203E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              {modalDoc === 'privacy' && (
                <>
                  <p>
                    SKILLMAP X stores your student profile, assessments, and roadmap milestones
                    under strict user-scoped access controls and Row Level Security.
                  </p>
                  <p>
                    AI prompts sent to Google Gemini are limited to structured academic and career
                    context, with credentials kept server-side and never exposed to client code.
                  </p>
                </>
              )}
              {modalDoc === 'terms' && (
                <>
                  <p>
                    Career recommendations generated by Google Gemini are advisory planning aids and
                    do not guarantee employment outcomes or compensation figures.
                  </p>
                  <p>
                    You retain ownership of uploaded resumes, project notes, and verified portfolio
                    artifacts stored in your account.
                  </p>
                </>
              )}
              {modalDoc === 'contact' && (
                <>
                  <p>
                    Need account support, security assistance, or campus integration guidance?
                  </p>
                  <p className="font-mono text-xs text-cyan-300">support@skillmapx.dev</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
