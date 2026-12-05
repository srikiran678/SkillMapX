import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Check, Compass, ExternalLink, Globe, Scale, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LinkButton, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type {
  CareerRole,
  DemandingSkillSuggestion,
  MarketSyncResult,
  ReadinessReport,
} from '@/types/api'

export function CareerExplorerPage() {
  const { profile, refreshProfile } = useAuth()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [selectedCareerId, setSelectedCareerId] = useState<string | null>(null)
  const [targetMessage, setTargetMessage] = useState<string | null>(null)
  const [syncResult, setSyncResult] = useState<MarketSyncResult | null>(null)

  const careersQuery = useQuery({
    queryKey: ['careers', search],
    queryFn: () =>
      apiRequest<{ items: CareerRole[] }>(
        `/careers?page_size=50${search ? `&q=${encodeURIComponent(search)}` : ''}`,
      ),
  })

  const activeId = selectedCareerId || profile?.target_career_id || careersQuery.data?.items[0]?.id
  const detailQuery = useQuery({
    queryKey: ['career-detail', activeId],
    enabled: Boolean(activeId),
    queryFn: () =>
      apiRequest<{
        id: string
        title: string
        category: string
        description: string
        benchmark_disclaimer: string
        assessment_requirements: string[]
        portfolio_suggestions: Array<{ title: string; difficulty: string }>
        requirements: Array<{
          id: string
          skill_id: string
          skill_name: string
          skill_category: string
          requirement_type: string
          recommended_proficiency: number
          importance_weight: number
        }>
      }>(`/careers/${activeId}`),
  })

  const selectMutation = useMutation({
    mutationFn: (careerId: string) =>
      apiRequest<{ career_title: string }>('/careers/select-target', {
        method: 'POST',
        body: JSON.stringify({ career_id: careerId }),
      }),
    onSuccess: async (data) => {
      await refreshProfile()
      setTargetMessage(`Target career updated to ${data.career_title}.`)
    },
  })

  const suggestedQuery = useQuery({
    queryKey: ['career-suggested-skills', activeId],
    enabled: Boolean(activeId),
    queryFn: () =>
      apiRequest<{ career_id: string; career_title: string; suggestions: DemandingSkillSuggestion[] }>(
        `/careers/${activeId}/suggested-skills`,
      ),
  })

  const syncMarketMutation = useMutation({
    mutationFn: (careerId: string) =>
      apiRequest<MarketSyncResult>(`/careers/${careerId}/sync-market-skills`, {
        method: 'POST',
      }),
    onSuccess: async (data) => {
      setSyncResult(data)
      setTargetMessage(
        `Synced ${data.postings_scanned} live postings for ${data.career_title}: ${data.created_skills_count} new skills imported, ${data.added_to_role_count} added to role.`,
      )
      await qc.invalidateQueries({ queryKey: ['career-detail', activeId] })
      await qc.invalidateQueries({ queryKey: ['career-suggested-skills', activeId] })
      await qc.invalidateQueries({ queryKey: ['careers'] })
      await qc.invalidateQueries({ queryKey: ['skill-map'] })
    },
  })

  const activeSuggestions =
    syncResult && syncResult.career_id === activeId
      ? syncResult.suggestions
      : suggestedQuery.data?.suggestions || []

  if (careersQuery.isLoading) {
    return (
      <AppShell title="Career Explorer">
        <LoadingState />
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Career Intelligence Explorer"
      subtitle="Explore curated competency requirements and select your target career"
    >
      <div className="space-y-5">
        {targetMessage && <SuccessNotice message={targetMessage} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            aria-label="Search career roles"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search career roles (e.g., AI Engineer, Full Stack)..."
            className="w-full max-w-md rounded-lg border border-[#1C2947] bg-[#0D1526] px-3 py-2 text-sm text-white placeholder:text-slate-400"
          />
          <LinkButton to="/careers/compare" variant="secondary">
            <Scale className="h-4 w-4" aria-hidden="true" /> Compare Careers
          </LinkButton>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2.5">
            {careersQuery.data?.items.map((c) => {
              const isSelected = c.id === activeId
              const isTarget = c.id === profile?.target_career_id
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedCareerId(c.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-cyan-400/50 bg-[#131E33]'
                      : 'border-[#1C2947] bg-[#0D1526] hover:border-slate-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{c.title}</span>
                    {isTarget && <Badge variant="emerald">Target</Badge>}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <span>{c.category}</span>
                    <span>•</span>
                    <span>{c.skill_count} competencies</span>
                  </div>
                </button>
              )
            })}
          </div>

          <SurfaceCard className="space-y-5 lg:col-span-2">
            {detailQuery.isLoading ? (
              <LoadingState label="Loading career specifications..." />
            ) : detailQuery.data ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Badge variant="cyan">{detailQuery.data.category}</Badge>
                    <h2 className="mt-2 text-2xl font-bold text-white">{detailQuery.data.title}</h2>
                    <p className="mt-1 text-sm text-slate-300">{detailQuery.data.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => syncMarketMutation.mutate(detailQuery.data!.id)}
                      disabled={syncMarketMutation.isPending}
                    >
                      <Globe className="h-4 w-4 text-cyan-400" />
                      {syncMarketMutation.isPending
                        ? 'Scanning Live Job Boards...'
                        : 'Import Live Market Skills (Online)'}
                    </Button>
                    <Button
                      onClick={() => selectMutation.mutate(detailQuery.data!.id)}
                      disabled={selectMutation.isPending}
                    >
                      <Compass className="h-4 w-4" />
                      {profile?.target_career_id === detailQuery.data.id
                        ? 'Current Target'
                        : 'Set as Target Career'}
                    </Button>
                  </div>
                </div>

                {syncMarketMutation.isError && (
                  <ErrorState
                    message={
                      syncMarketMutation.error instanceof Error
                        ? syncMarketMutation.error.message
                        : 'Live online market sync failed.'
                    }
                  />
                )}

                {syncResult?.career_id === detailQuery.data.id && (
                  <div className="flex flex-wrap gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3 text-xs">
                    {syncResult.sources_checked.map((src) => (
                      <Badge
                        key={src.source}
                        variant={src.status === 'ok' ? 'cyan' : 'amber'}
                      >
                        {src.source}: {src.status === 'ok' ? `${src.postings_scanned} postings` : src.status}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-xs text-slate-400">
                  {detailQuery.data.benchmark_disclaimer}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-semibold text-white">
                    Weighted Skill Requirements
                  </h3>
                  <div className="space-y-2">
                    {detailQuery.data.requirements.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/skills/${r.skill_id}`}
                            className="font-medium text-slate-100 hover:text-cyan-300"
                          >
                            {r.skill_name}
                          </Link>
                          <Badge
                            variant={
                              r.requirement_type === 'required'
                                ? 'cyan'
                                : r.requirement_type === 'foundational'
                                  ? 'blue'
                                  : 'neutral'
                            }
                          >
                            {r.requirement_type}
                          </Badge>
                        </div>
                        <div className="font-mono text-slate-300">
                          Target {Math.round(r.recommended_proficiency * 100)}% • Weight{' '}
                          {r.importance_weight}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Market Demanding Skills Suggested for User */}
                <div className="space-y-3 border-t border-[#1C2947] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-cyan-400" />
                        <h3 className="text-sm font-semibold text-white">
                          Demanding Skills Suggested For You
                        </h3>
                      </div>
                      <p className="text-xs text-slate-400">
                        Ranked by live job-board frequency and prioritized by your unverified gaps.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeSuggestions.map((s) => (
                      <div
                        key={s.skill_id}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5 text-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/skills/${s.skill_id}`}
                              className="font-semibold text-white hover:text-cyan-300"
                            >
                              {s.skill_name}
                            </Link>
                            <Badge variant="violet">Demand {s.demand_score}%</Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                s.student_status === 'mastered'
                                  ? 'emerald'
                                  : s.student_status === 'developing'
                                    ? 'cyan'
                                    : 'amber'
                              }
                            >
                              {s.student_status} ({s.verified_pct}%)
                            </Badge>
                            {s.demand_mentions > 0 && (
                              <span className="text-[11px] text-slate-400">
                                {s.demand_mentions} live matches
                              </span>
                            )}
                            {s.imported_new && <Badge variant="blue">Newly Imported</Badge>}
                          </div>
                          {s.career_relevance && (
                            <p className="text-[11px] leading-relaxed text-slate-400">
                              {s.career_relevance}
                            </p>
                          )}
                          {s.sample_postings.length > 0 && s.sample_postings[0].url && (
                            <a
                              href={s.sample_postings[0].url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                {s.sample_postings[0].company} — {s.sample_postings[0].title}
                              </span>
                            </a>
                          )}
                        </div>
                        <div className="flex items-center justify-between border-t border-[#1C2947] pt-2">
                          <span className="text-[11px] text-slate-400">{s.recommended_action}</span>
                          <LinkButton
                            to={`/assessments?skill_id=${s.skill_id}`}
                            variant={s.student_status === 'missing' ? 'primary' : 'secondary'}
                            className="px-2.5 py-1 text-[11px]"
                          >
                            Assess Skill
                          </LinkButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : null}
          </SurfaceCard>
        </div>
      </div>
    </AppShell>
  )
}

export function CareerComparisonPage() {
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const careersQuery = useQuery({
    queryKey: ['careers-all'],
    queryFn: () => apiRequest<{ items: CareerRole[] }>('/careers?page_size=50'),
  })

  const compareMutation = useMutation({
    mutationFn: (ids: string[]) =>
      apiRequest<{ comparisons: ReadinessReport[]; shared_skills: string[] }>('/careers/compare', {
        method: 'POST',
        body: JSON.stringify({ career_ids: ids }),
      }),
  })

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
          ? [...prev, id]
          : prev,
    )
  }

  return (
    <AppShell
      title="Career Comparison"
      subtitle="Compare 2 to 4 career paths against your verified readiness"
    >
      <div className="space-y-6">
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              Select 2–4 Roles ({selectedIds.length} selected)
            </h2>
            <Button
              disabled={selectedIds.length < 2 || compareMutation.isPending}
              onClick={() => compareMutation.mutate(selectedIds)}
            >
              {compareMutation.isPending ? 'Comparing...' : 'Run Comparison'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {careersQuery.data?.items.map((c) => {
              const active = selectedIds.includes(c.id)
              return (
                <button
                  key={c.id}
                  onClick={() => toggle(c.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-[#24345A] bg-[#080E1E] text-slate-300'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  {c.title}
                </button>
              )
            })}
          </div>
        </SurfaceCard>

        {compareMutation.isError && (
          <ErrorState
            message={
              compareMutation.error instanceof Error
                ? compareMutation.error.message
                : 'Comparison failed'
            }
          />
        )}

        {compareMutation.data && (
          <>
            <SurfaceCard>
              <h3 className="mb-4 text-sm font-semibold text-white">Readiness & Competency Comparison</h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={compareMutation.data.comparisons.map((c) => ({
                      name: c.career_title,
                      Readiness: c.overall_readiness,
                      Technical: c.technical_competency,
                      Foundational: c.foundational_competency,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" domain={[0, 100]} fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D1526',
                        borderColor: '#334155',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="Readiness" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Technical" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Foundational" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-2">
              <h3 className="text-sm font-semibold text-white">Shared Core Skills Across Selected Roles</h3>
              <div className="flex flex-wrap gap-2">
                {compareMutation.data.shared_skills.length === 0 ? (
                  <span className="text-xs text-slate-400">No overlapping skills across all selected roles.</span>
                ) : (
                  compareMutation.data.shared_skills.map((s) => (
                    <Badge key={s} variant="cyan">
                      {s}
                    </Badge>
                  ))
                )}
              </div>
            </SurfaceCard>
          </>
        )}
      </div>
    </AppShell>
  )
}
