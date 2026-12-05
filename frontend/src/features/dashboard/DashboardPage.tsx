import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Compass, GitBranch, Globe, ShieldAlert, Sparkles, Target } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, EmptyState, ErrorState, LinkButton, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type {
  CareerRecommendation,
  DemandingSkillSuggestion,
  LearningPlan,
  LearningTask,
  MarketSyncResult,
  ReadinessReport,
} from '@/types/api'

export function DashboardPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [advisorPrompt, setAdvisorPrompt] = useState(
    'What should I prioritize this week based on my verified skill gaps?',
  )
  const [syncNotice, setSyncNotice] = useState<string | null>(null)

  const readinessQuery = useQuery({
    queryKey: ['readiness', profile?.target_career_id],
    queryFn: () => apiRequest<ReadinessReport>('/readiness'),
  })

  const learningQuery = useQuery({
    queryKey: ['learning-active'],
    queryFn: () => apiRequest<{ plan: LearningPlan | null; tasks: LearningTask[] }>('/learning/plans/active'),
  })

  const recommendationsQuery = useQuery({
    queryKey: ['career-recommendations', profile?.id],
    queryFn: () => apiRequest<CareerRecommendation[]>('/profiles/me/recommendations'),
  })

  const regenerateRecsMutation = useMutation({
    mutationFn: () =>
      apiRequest<CareerRecommendation[]>('/profiles/me/recommendations/generate', {
        method: 'POST',
      }),
    onSuccess: () => {
      void recommendationsQuery.refetch()
    },
  })

  const targetCareerIdForSync = readinessQuery.data?.career_id || profile?.target_career_id
  const marketSuggestionsQuery = useQuery({
    queryKey: ['dashboard-market-suggestions', targetCareerIdForSync],
    enabled: Boolean(targetCareerIdForSync),
    queryFn: () =>
      apiRequest<{ suggestions: DemandingSkillSuggestion[] }>(
        `/careers/${targetCareerIdForSync}/suggested-skills`,
      ),
  })

  const syncMarketMutation = useMutation({
    mutationFn: () =>
      apiRequest<MarketSyncResult>(`/careers/${targetCareerIdForSync}/sync-market-skills`, {
        method: 'POST',
      }),
    onSuccess: async (data) => {
      setSyncNotice(
        `Synced ${data.postings_scanned} live job postings for ${data.career_title}: ${data.created_skills_count} new skills imported, ${data.added_to_role_count} linked.`,
      )
      await qc.invalidateQueries({ queryKey: ['dashboard-market-suggestions', targetCareerIdForSync] })
      await qc.invalidateQueries({ queryKey: ['readiness'] })
    },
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
      <AppShell title="Workspace Overview" subtitle="Calculating readiness diff">
        <LoadingState />
      </AppShell>
    )
  }

  if (readinessQuery.isError) {
    return (
      <AppShell title="Workspace Overview">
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
      title="Workspace Overview"
      subtitle={`Target Career: ${readiness.career_title}`}
    >
      <div className="space-y-6">
        {!profile?.onboarding_completed && (
          <SurfaceCard className="flex flex-col justify-between gap-3 border-violet-500/35 bg-violet-500/10 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-white">
                Complete your 6-step student onboarding baseline
              </p>
              <p className="text-xs text-slate-300">
                Add your academic background, weekly study budget, and target career for tailored guidance.
              </p>
            </div>
            <LinkButton to="/onboarding">Start Onboarding</LinkButton>
          </SurfaceCard>
        )}

        {/* Asymmetric Readiness Telemetry Strip */}
        <SurfaceCard className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 lg:border-r lg:border-[#1C2947] lg:pr-6">
            <div className="text-xs font-medium text-slate-400">Overall Career Readiness</div>
            <div className="mt-1.5 flex items-baseline gap-3">
              <span className="font-mono text-4xl font-bold tabular-nums text-cyan-300">
                {readiness.overall_readiness}%
              </span>
              <span className="font-mono text-xs text-slate-400">
                {readiness.overall_readiness >= 75
                  ? 'interview-ready'
                  : readiness.overall_readiness >= 40
                    ? 'in-progress'
                    : 'building-foundations'}
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#15203E]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400"
                style={{ width: `${Math.min(100, readiness.overall_readiness)}%` }}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
            <div className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5">
              <div className="text-xs text-slate-400">Evidence Confidence</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                {readiness.evidence_confidence}%
              </div>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                {readiness.skills_assessed_count}/{readiness.skills_total_count} verified
              </p>
            </div>

            <div className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5">
              <div className="text-xs text-slate-400">Technical Competency</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                {readiness.technical_competency}%
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Weighted core stack</p>
            </div>

            <div className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5">
              <div className="text-xs text-slate-400">Foundational Competency</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                {readiness.foundational_competency}%
              </div>
              <p className="mt-1 text-[11px] text-slate-400">CS &amp; problem solving</p>
            </div>
          </div>
        </SurfaceCard>

        {/* Gemini Advisory Career Recommendations */}
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white">AI Career Recommendations</h2>
                <Badge variant="violet">Gemini Advisory</Badge>
              </div>
              <p className="text-xs text-slate-400">
                Advisory pathways generated from your onboarding profile — separate from verified assessment scores.
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => regenerateRecsMutation.mutate()}
              disabled={regenerateRecsMutation.isPending}
              className="text-xs"
            >
              {regenerateRecsMutation.isPending ? 'Generating...' : 'Refresh Recommendations'}
            </Button>
          </div>
          {regenerateRecsMutation.isError && (
            <ErrorState
              message={
                regenerateRecsMutation.error instanceof Error
                  ? regenerateRecsMutation.error.message
                  : 'Could not generate AI recommendations.'
              }
            />
          )}
          {!recommendationsQuery.data || recommendationsQuery.data.length === 0 ? (
            <EmptyState
              title="No AI Career Recommendations Generated Yet"
              description="Complete onboarding or click Refresh Recommendations once GEMINI_API_KEY is active on the backend."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {recommendationsQuery.data.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{rec.career_name}</span>
                    <Badge variant="cyan">{Math.round(rec.compatibility_score)}% fit</Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">{rec.explanation}</p>
                  {rec.recommended_skills.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {rec.recommended_skills.slice(0, 3).map((sk) => (
                        <span
                          key={sk}
                          className="rounded border border-[#24345A] bg-[#0C1427] px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">{rec.roadmap_summary}</p>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        {/* Live Market Demanding Skills Suggested For User */}
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-cyan-400" />
                <h2 className="text-base font-semibold text-white">
                  Demanding Skills Suggested for {readiness.career_title}
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Fetch real-time skills from live remote &amp; tech job boards and jump straight into verification.
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => syncMarketMutation.mutate()}
              disabled={!targetCareerIdForSync || syncMarketMutation.isPending}
              className="text-xs"
            >
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
              {syncMarketMutation.isPending ? 'Scanning Online Jobs...' : 'Sync Online Demand'}
            </Button>
          </div>
          {syncNotice && <SuccessNotice message={syncNotice} />}
          {syncMarketMutation.isError && (
            <ErrorState
              message={
                syncMarketMutation.error instanceof Error
                  ? syncMarketMutation.error.message
                  : 'Live market sync failed.'
              }
            />
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(syncMarketMutation.data?.suggestions || marketSuggestionsQuery.data?.suggestions || [])
              .slice(0, 4)
              .map((s) => (
                <div
                  key={s.skill_id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5 text-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-white">{s.skill_name}</span>
                      <Badge variant="violet">{s.demand_score}%</Badge>
                    </div>
                    <Badge
                      variant={
                        s.student_status === 'mastered'
                          ? 'emerald'
                          : s.student_status === 'developing'
                            ? 'cyan'
                            : 'amber'
                      }
                    >
                      {s.student_status}
                    </Badge>
                  </div>
                  <LinkButton
                    to={`/assessments?skill_id=${s.skill_id}`}
                    variant="secondary"
                    className="mt-1 w-full py-1.5 text-[11px]"
                  >
                    {s.recommended_action}
                  </LinkButton>
                </div>
              ))}
          </div>
        </SurfaceCard>

        {/* Priority Skill Gaps + Quick Actions */}
        <div className="grid gap-6 lg:grid-cols-3">
          <SurfaceCard className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Priority Skill Gaps</h2>
                <p className="text-xs text-zinc-400">
                  Sorted by role weight and proficiency delta
                </p>
              </div>
              <Link
                to="/skill-map"
                className="inline-flex items-center gap-1 font-mono text-xs text-cyan-300 hover:underline"
              >
                Open Skill Graph <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {readiness.skill_gaps.length === 0 ? (
              <EmptyState
                title="Zero Open Skill Gaps"
                description="Everything required for this target role is verified. Compare against a senior role or ship a portfolio spec."
              />
            ) : (
              <div className="space-y-2">
                {readiness.skill_gaps.slice(0, 6).map((g) => (
                  <div
                    key={g.skill_id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#1C2947] bg-[#080E1E] p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-rose-400">Δ</span>
                        <Link
                          to={`/skills/${g.skill_id}`}
                          className="text-sm font-medium text-white hover:text-cyan-300"
                        >
                          {g.skill_name}
                        </Link>
                        <Badge variant={g.requirement_type === 'required' ? 'violet' : 'neutral'}>
                          {g.requirement_type}
                        </Badge>
                        <Badge variant="amber">{g.verification_tier}</Badge>
                      </div>
                      {g.missing_prerequisites.length > 0 && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-amber-300">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          <span>Blocked by: {g.missing_prerequisites.join(', ')}</span>
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-zinc-300">
                        {Math.round(g.verified_proficiency * 100)}% /{' '}
                        {Math.round(g.recommended_proficiency * 100)}%
                      </span>
                      <LinkButton
                        to={`/assessments?skill_id=${g.skill_id}`}
                        variant="secondary"
                        className="px-3 py-1 text-xs"
                      >
                        Assess
                      </LinkButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <h2 className="text-base font-semibold text-white">Next Actions</h2>
            <ul className="space-y-2 text-sm text-zinc-300">
              {readiness.recommended_next_actions.map((act, idx) => (
                <li
                  key={idx}
                  className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-2.5 text-xs leading-relaxed"
                >
                  {act}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <LinkButton to="/assessments" className="w-full text-xs">
                <Target className="h-3.5 w-3.5" aria-hidden="true" /> Assess
              </LinkButton>
              <LinkButton to="/careers" variant="secondary" className="w-full text-xs">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Careers
              </LinkButton>
              <LinkButton to="/skill-map" variant="secondary" className="w-full text-xs">
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" /> Graph
              </LinkButton>
              <LinkButton to="/learning" variant="secondary" className="w-full text-xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Missions
              </LinkButton>
            </div>
          </SurfaceCard>
        </div>

        {/* Active Learning Missions + Career Agent */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Active Learning Missions</h2>
              <Link to="/learning" className="font-mono text-xs text-cyan-300 hover:underline">
                Manage Plan
              </Link>
            </div>
            {!learningQuery.data?.plan ? (
              <EmptyState
                title="No Active Learning Plan"
                description="Generate an adaptive learning plan tailored to your target role and weekly study hours."
                action={<LinkButton to="/learning">Generate Learning Plan</LinkButton>}
              />
            ) : (
              <div className="space-y-2">
                {learningQuery.data.tasks.slice(0, 4).map((t) => (
                  <Link
                    key={t.id}
                    to={`/learning/tasks/${t.id}`}
                    className="flex items-center justify-between rounded-xl border border-[#1C2947] bg-[#080E1E] p-3 hover:border-blue-400/50"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{t.title}</div>
                      <div className="font-mono text-[11px] tabular-nums text-slate-400">
                        {t.task_type} • {t.estimated_minutes}m
                      </div>
                    </div>
                    <Badge variant={t.status === 'completed' ? 'cyan' : 'neutral'}>
                      {t.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-400" />
              <h2 className="text-base font-semibold text-white">Ask Career Advisor</h2>
            </div>
            <p className="text-xs text-slate-400">
              Grounded strictly in your stored evidence and target role.
            </p>
            <div className="flex gap-2">
              <input
                aria-label="Ask Career Advisor question"
                value={advisorPrompt}
                onChange={(e) => setAdvisorPrompt(e.target.value)}
                className="flex-1 rounded-lg border border-[#24345A] bg-[#070D1D] px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
              <Button
                onClick={() => guidanceMutation.mutate()}
                disabled={guidanceMutation.isPending}
              >
                {guidanceMutation.isPending ? 'Running...' : 'Ask'}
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
              <div className="space-y-2 rounded-xl border border-[#24345A] bg-[#080E1E] p-3 text-xs text-slate-200">
                <p className="font-semibold text-cyan-300">Gap Analysis</p>
                <p>{guidanceMutation.data.guidance.gap_explanation}</p>
                <p className="font-semibold text-violet-300">Recommended Priorities</p>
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
