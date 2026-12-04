import { useMutation, useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, EmptyState, ErrorState, LoadingState, SurfaceCard } from '@/components/ui'
import { apiRequest, getAccessToken, getApiBaseUrl } from '@/lib/api'
import type { ReadinessReport } from '@/types/api'

interface AnalyticsOverview {
  readiness: ReadinessReport
  snapshots: Array<{
    id: string
    readiness_score: number
    technical_score: number
    foundational_score: number
    evidence_confidence: number
    snapshot_reason: string
    recorded_at: string
  }>
  category_distribution: Array<{ category: string; score: number }>
  activity_summary: {
    assessments_completed: number
    learning_tasks_completed: number
    learning_tasks_total: number
    projects_completed: number
    projects_active: number
    evidence_records: number
  }
  recent_evidence: Array<{
    id: string
    skill_name: string
    evidence_type: string
    score: number
    verification_tier: string
    created_at: string
  }>
}

export function ProgressAnalyticsPage() {
  const analyticsQuery = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => apiRequest<AnalyticsOverview>('/analytics/overview'),
  })

  const progressAgentMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        analysis: {
          observed_trends: string[]
          bottlenecks: string[]
          next_actions: string[]
          summary: string
        }
      }>('/agents/progress-analysis', { method: 'POST' }),
  })

  if (analyticsQuery.isLoading) {
    return (
      <AppShell title="Progress Analytics">
        <LoadingState />
      </AppShell>
    )
  }

  if (analyticsQuery.isError || !analyticsQuery.data) {
    return (
      <AppShell title="Progress Analytics">
        <ErrorState message="Could not load analytics." onRetry={() => analyticsQuery.refetch()} />
      </AppShell>
    )
  }

  const data = analyticsQuery.data
  const trendData = data.snapshots.map((s, idx) => ({
    label: `#${idx + 1} (${new Date(s.recorded_at).toLocaleDateString()})`,
    Readiness: s.readiness_score,
    Confidence: s.evidence_confidence,
  }))

  return (
    <AppShell
      title="Progress Analytics"
      subtitle="Verified historical snapshots and competency growth — zero fabricated points"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SurfaceCard>
            <div className="text-xs text-slate-400">Assessments Evaluated</div>
            <div className="mt-1 font-mono text-2xl font-bold text-cyan-400">
              {data.activity_summary.assessments_completed}
            </div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Learning Tasks Completed</div>
            <div className="mt-1 font-mono text-2xl font-bold text-blue-400">
              {data.activity_summary.learning_tasks_completed} /{' '}
              {data.activity_summary.learning_tasks_total}
            </div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Projects Completed</div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">
              {data.activity_summary.projects_completed}
            </div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Verified Evidence Records</div>
            <div className="mt-1 font-mono text-2xl font-bold text-violet-400">
              {data.activity_summary.evidence_records}
            </div>
          </SurfaceCard>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard>
            <h2 className="mb-3 text-base font-semibold text-white">Career Readiness Over Time</h2>
            {trendData.length === 0 ? (
              <EmptyState
                title="No Historical Snapshots Yet"
                description="Complete onboarding, assessments, or evidence submissions to record real progress snapshots."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0D1526', borderColor: '#334155' }}
                    />
                    <Line type="monotone" dataKey="Readiness" stroke="#06b6d4" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="Confidence" stroke="#8b5cf6" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard>
            <h2 className="mb-3 text-base font-semibold text-white">Competency Distribution by Category</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.category_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={10} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0D1526', borderColor: '#334155' }}
                  />
                  <Bar dataKey="score" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">AI Progress Analysis Agent</h2>
              <p className="text-xs text-slate-400">
                Analyzes your real snapshot trajectory and evidence velocity.
              </p>
            </div>
            <Button
              onClick={() => progressAgentMutation.mutate()}
              disabled={progressAgentMutation.isPending}
            >
              <Sparkles className="h-4 w-4" />
              {progressAgentMutation.isPending ? 'Analyzing...' : 'Analyze Progress'}
            </Button>
          </div>
          {progressAgentMutation.isError && (
            <ErrorState
              message={
                progressAgentMutation.error instanceof Error
                  ? progressAgentMutation.error.message
                  : 'Progress analysis failed'
              }
            />
          )}
          {progressAgentMutation.data && (
            <div className="space-y-2 rounded-lg border border-cyan-500/20 bg-[#060B18] p-3 text-xs text-slate-200">
              <p>{progressAgentMutation.data.analysis.summary}</p>
              <ul className="list-disc pl-4 text-cyan-200">
                {progressAgentMutation.data.analysis.next_actions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </SurfaceCard>
      </div>
    </AppShell>
  )
}

export function CareerReportPage() {
  const reportQuery = useQuery({
    queryKey: ['career-report'],
    queryFn: () =>
      apiRequest<AnalyticsOverview & { student: { full_name: string; email: string } }>(
        '/analytics/report?format=json',
      ),
  })

  const downloadMarkdown = async () => {
    const token = await getAccessToken()
    const resp = await fetch(`${getApiBaseUrl()}/analytics/report?format=markdown`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    const text = await resp.text()
    const blob = new Blob([text], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'skillmap-x-career-report.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (reportQuery.isLoading) {
    return (
      <AppShell title="Career Report">
        <LoadingState />
      </AppShell>
    )
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <AppShell title="Career Report">
        <ErrorState message="Could not generate career report." />
      </AppShell>
    )
  }

  const { student, readiness } = reportQuery.data

  return (
    <AppShell
      title="Downloadable Career Readiness Report"
      subtitle={`Prepared for ${student.full_name} (${student.email})`}
    >
      <div className="space-y-6">
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="cyan">{readiness.career_title}</Badge>
            <div className="mt-2 font-mono text-3xl font-bold text-white">
              Readiness: {readiness.overall_readiness}% • Confidence: {readiness.evidence_confidence}%
            </div>
            <p className="mt-1 text-xs text-slate-400">Formula: {readiness.formula}</p>
          </div>
          <Button onClick={downloadMarkdown}>
            <Download className="h-4 w-4" /> Download Markdown Report
          </Button>
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Skill Verification Matrix</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-2 pr-3">Skill</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2 pr-3">Verified</th>
                  <th className="py-2 pr-3">Target</th>
                  <th className="py-2">Tier</th>
                </tr>
              </thead>
              <tbody>
                {readiness.breakdown.map((b) => (
                  <tr key={b.skill_id} className="border-b border-slate-800/80 text-slate-200">
                    <td className="py-2 pr-3 font-medium">{b.skill_name}</td>
                    <td className="py-2 pr-3">{b.requirement_type}</td>
                    <td className="py-2 pr-3 font-mono">{b.importance_weight}</td>
                    <td className="py-2 pr-3 font-mono text-cyan-400">
                      {Math.round(b.verified_proficiency * 100)}%
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {Math.round(b.recommended_proficiency * 100)}%
                    </td>
                    <td className="py-2">
                      <Badge variant="neutral">{b.verification_tier}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      </div>
    </AppShell>
  )
}
