import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Bot, Compass, GitBranch, ShieldAlert, Sparkles, Target } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, EmptyState, ErrorState, LoadingState, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type { LearningPlan, LearningTask, ReadinessReport } from '@/types/api'

export function DashboardPage() {
  const { profile } = useAuth()
  const [advisorPrompt, setAdvisorPrompt] = useState(
    'What should I prioritize this week based on my verified skill gaps?',
  )

  const readinessQuery = useQuery({
    queryKey: ['readiness', profile?.target_career_id],
    queryFn: () => apiRequest<ReadinessReport>('/readiness'),
  })

  const learningQuery = useQuery({
    queryKey: ['learning-active'],
    queryFn: () => apiRequest<{ plan: LearningPlan | null; tasks: LearningTask[] }>('/learning/plans/active'),
  })

  const guidanceMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        agent_run_id: string
        guidance: {
          verified_facts_summary: string[]
          gap_explanation: string
          recommended_priorities: string[]
          preparation_plan_summary: string
          distinction_note: string
        }
      }>('/agents/career-guidance', {
        method: 'POST',
        body: JSON.stringify({
          career_id: profile?.target_career_id || undefined,
          question: advisorPrompt,
        }),
      }),
  })

  if (readinessQuery.isLoading) {
    return (
      <AppShell title="Student Dashboard" subtitle="Real-time readiness & career execution">
        <LoadingState />
      </AppShell>
    )
  }

  if (readinessQuery.isError) {
    return (
      <AppShell title="Student Dashboard">
        <ErrorState
          message={
            readinessQuery.error instanceof Error
              ? readinessQuery.error.message
              : 'Failed to load readiness dashboard'
          }
          onRetry={() => readinessQuery.refetch()}
        />
      </AppShell>
    )
  }

  const readiness = readinessQuery.data!

  return (
    <AppShell
      title="Student Command Dashboard"
      subtitle={`Target Career: ${readiness.career_title}`}
    >
      <div className="space-y-6">
        {!profile?.onboarding_completed && (
          <SurfaceCard className="flex flex-col justify-between gap-3 border-cyan-500/30 bg-cyan-500/5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-cyan-200">
                Complete your guided onboarding to initialize your personal baseline
              </p>
              <p className="text-xs text-slate-400">
                Set your academic background, weekly study budget, and target career.
              </p>
            </div>
            <Link to="/onboarding">
              <Button>Start Onboarding</Button>
            </Link>
          </SurfaceCard>
        )}

        {/* Top KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SurfaceCard>
            <div className="text-xs font-medium text-slate-400">Overall Career Readiness</div>
            <div className="mt-2 font-mono text-3xl font-bold text-cyan-400">
              {readiness.overall_readiness}%
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800">
              <div
                className="h-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500"
                style={{ width: `${Math.min(100, readiness.overall_readiness)}%` }}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard>
            <div className="text-xs font-medium text-slate-400">Evidence Confidence</div>
            <div className="mt-2 font-mono text-3xl font-bold text-violet-400">
              {readiness.evidence_confidence}%
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {readiness.skills_assessed_count} of {readiness.skills_total_count} skills verified
            </p>
          </SurfaceCard>

          <SurfaceCard>
            <div className="text-xs font-medium text-slate-400">Technical Competency</div>
            <div className="mt-2 font-mono text-3xl font-bold text-blue-400">
              {readiness.technical_competency}%
            </div>
            <p className="mt-1 text-xs text-slate-400">Weighted required technical skills</p>
          </SurfaceCard>

          <SurfaceCard>
            <div className="text-xs font-medium text-slate-400">Foundational Competency</div>
            <div className="mt-2 font-mono text-3xl font-bold text-emerald-400">
              {readiness.foundational_competency}%
            </div>
            <p className="mt-1 text-xs text-slate-400">CS, problem-solving & core foundations</p>
          </SurfaceCard>
        </div>

        {/* Quick Actions + Skill Gaps */}
        <div className="grid gap-6 lg:grid-cols-3">
          <SurfaceCard className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Priority Skill Gaps</h2>
                <p className="text-xs text-slate-400">
                  Sorted by career importance weight and proficiency deficit
                </p>
              </div>
              <Link to="/skill-map" className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline">
                Open Skill Map <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {readiness.skill_gaps.length === 0 ? (
              <EmptyState
                title="All Target Competencies Met"
                description="You have verified every skill required for this role. Explore advanced projects or compare higher-tier roles."
              />
            ) : (
              <div className="space-y-2.5">
                {readiness.skill_gaps.slice(0, 6).map((g) => (
                  <div
                    key={g.skill_id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-slate-400/15 bg-[#060B18] p-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/skills/${g.skill_id}`}
                          className="text-sm font-medium text-white hover:text-cyan-300"
                        >
                          {g.skill_name}
                        </Link>
                        <Badge variant={g.requirement_type === 'required' ? 'cyan' : 'neutral'}>
                          {g.requirement_type}
                        </Badge>
                        <Badge variant="amber">{g.verification_tier}</Badge>
                      </div>
                      {g.missing_prerequisites.length > 0 && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-amber-300">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Prerequisites needed: {g.missing_prerequisites.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-slate-300">
                        {Math.round(g.verified_proficiency * 100)}% /{' '}
                        {Math.round(g.recommended_proficiency * 100)}%
                      </span>
                      <Link to={`/assessments?skill_id=${g.skill_id}`}>
                        <Button variant="secondary" className="px-3 py-1 text-xs">
                          Assess
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <h2 className="text-base font-semibold text-white">Recommended Next Actions</h2>
            <ul className="space-y-2 text-sm text-slate-300">
              {readiness.recommended_next_actions.map((act, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-slate-400/15 bg-[#060B18] p-2.5 text-xs"
                >
                  {act}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Link to="/assessments">
                <Button className="w-full text-xs">
                  <Target className="h-3.5 w-3.5" /> Assess
                </Button>
              </Link>
              <Link to="/careers">
                <Button variant="secondary" className="w-full text-xs">
                  <Compass className="h-3.5 w-3.5" /> Careers
                </Button>
              </Link>
              <Link to="/skill-map">
                <Button variant="secondary" className="w-full text-xs">
                  <GitBranch className="h-3.5 w-3.5" /> Graph
                </Button>
              </Link>
              <Link to="/learning">
                <Button variant="secondary" className="w-full text-xs">
                  <Sparkles className="h-3.5 w-3.5" /> Missions
                </Button>
              </Link>
            </div>
          </SurfaceCard>
        </div>

        {/* Active Learning Missions + Career Intelligence AI Agent */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Active Learning Missions</h2>
              <Link to="/learning" className="text-xs text-cyan-400 hover:underline">
                Manage Plan
              </Link>
            </div>
            {!learningQuery.data?.plan ? (
              <EmptyState
                title="No Active Learning Plan"
                description="Generate an adaptive daily, weekly, or monthly learning plan tailored to your missing prerequisites."
                action={
                  <Link to="/learning">
                    <Button>Generate Learning Plan</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2">
                {learningQuery.data.tasks.slice(0, 4).map((t) => (
                  <Link
                    key={t.id}
                    to={`/learning/tasks/${t.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-400/15 bg-[#060B18] p-3 hover:border-cyan-500/40"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{t.title}</div>
                      <div className="text-xs text-slate-400">
                        {t.task_type} • {t.estimated_minutes} min
                      </div>
                    </div>
                    <Badge variant={t.status === 'completed' ? 'emerald' : 'cyan'}>
                      {t.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-cyan-400" />
              <h2 className="text-base font-semibold text-white">Career Intelligence Agent</h2>
            </div>
            <p className="text-xs text-slate-400">
              Ask grounded career questions based strictly on your stored evidence and target role.
            </p>
            <div className="flex gap-2">
              <input
                value={advisorPrompt}
                onChange={(e) => setAdvisorPrompt(e.target.value)}
                className="flex-1 rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
              />
              <Button
                onClick={() => guidanceMutation.mutate()}
                disabled={guidanceMutation.isPending}
              >
                {guidanceMutation.isPending ? 'Thinking...' : 'Ask'}
              </Button>
            </div>
            {guidanceMutation.isError && (
              <ErrorState
                message={
                  guidanceMutation.error instanceof Error
                    ? guidanceMutation.error.message
                    : 'Career agent error'
                }
              />
            )}
            {guidanceMutation.data && (
              <div className="space-y-2 rounded-lg border border-cyan-500/20 bg-[#060B18] p-3 text-xs text-slate-200">
                <p className="font-semibold text-cyan-300">Gap Analysis:</p>
                <p>{guidanceMutation.data.guidance.gap_explanation}</p>
                <p className="font-semibold text-cyan-300">Recommended Priorities:</p>
                <ul className="list-disc pl-4">
                  {guidanceMutation.data.guidance.recommended_priorities.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                <p className="text-[11px] text-slate-400">
                  {guidanceMutation.data.guidance.distinction_note}
                </p>
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </AppShell>
  )
}
