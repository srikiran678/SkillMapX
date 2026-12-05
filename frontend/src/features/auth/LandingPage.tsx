import { Navigate } from 'react-router-dom'
import { ArrowRight, PlayCircle, Sparkles } from 'lucide-react'
import { LandingNavbar } from '@/components/landing/LandingNavbar'
import { SkillNetworkBg } from '@/components/landing/SkillNetworkBg'
import { HeroDashboardPreview } from '@/components/landing/HeroDashboardPreview'
import { CareerExplorerSection } from '@/components/landing/CareerExplorerSection'
import {
  AiIntelligenceSection,
  DashboardShowcaseSection,
  FinalCtaAndFooter,
  HowItWorksSection,
  PlatformFeaturesSection,
  TrustAndValueSection,
} from '@/components/landing/LandingSections'
import { LinkButton } from '@/components/ui'
import { useAuth } from '@/lib/authContext'

export function LandingPage() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div id="home" className="min-h-dvh bg-[#060B18] text-slate-100">
      <LandingNavbar />

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden pb-20 pt-14 sm:pt-20 lg:pb-28">
          <SkillNetworkBg />
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Discover Your Skills. Map Your Future.</span>
                </div>

                <h1 className="text-balance text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
                  Your Skills Define Your Future.
                  <br />
                  Discover Where They Can Take You.
                </h1>

                <p className="max-w-xl text-pretty text-base leading-relaxed text-slate-300 sm:text-lg">
                  Understand your strengths, identify missing skills and discover personalized
                  career pathways with AI-powered skill intelligence.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <LinkButton to="/register" className="px-6 py-3 text-sm">
                    <span>Explore My Career Path</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </LinkButton>
                  <a
                    href="#how-it-works"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#24345A] bg-[#0C1427]/90 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-blue-400/50 hover:text-white"
                  >
                    <PlayCircle className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    <span>See How It Works</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <HeroDashboardPreview />
              </div>
            </div>
          </div>
        </section>

        <TrustAndValueSection />
        <PlatformFeaturesSection />
        <HowItWorksSection />
        <CareerExplorerSection />
        <AiIntelligenceSection />
        <DashboardShowcaseSection />
        <FinalCtaAndFooter />
      </main>
    </div>
  )
}
