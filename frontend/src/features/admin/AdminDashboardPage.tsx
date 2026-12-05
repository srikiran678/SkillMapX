import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'

export function AdminDashboardPage() {
  const qc = useQueryClient()
  const [skillSlug, setSkillSlug] = useState('')
  const [skillName, setSkillName] = useState('')
  const [skillCategory, setSkillCategory] = useState('Artificial Intelligence')
  const [skillDesc, setSkillDesc] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () =>
      apiRequest<{
        students_count: number
        careers_count: number
        skills_count: number
        agent_runs_count: number
        failed_agent_runs: number
      }>('/admin/overview'),
  })

  const runsQuery = useQuery({
    queryKey: ['admin-runs'],
    queryFn: () =>
      apiRequest<{
        items: Array<{
          id: string
          agent_name: string
          status: string
          latency_ms: number
          error_message: string | null
        }>
      }>('/admin/agent-runs'),
  })

  const auditQuery = useQuery({
    queryKey: ['admin-audits'],
    queryFn: () =>
      apiRequest<{
        items: Array<{ id: string; action: string; resource_type: string; created_at: string }>
      }>('/admin/audit-logs'),
  })

  const createSkillMutation = useMutation({
    mutationFn: () =>
      apiRequest('/admin/skills', {
        method: 'POST',
        body: JSON.stringify({
          slug: skillSlug,
          name: skillName,
          category: skillCategory,
          description: skillDesc,
          difficulty: 'intermediate',
        }),
      }),
    onSuccess: async () => {
      setSkillSlug('')
      setSkillName('')
      setSkillDesc('')
      setNotice('Skill added to taxonomy.')
      await qc.invalidateQueries({ queryKey: ['admin-overview'] })
    },
  })

  if (overviewQuery.isLoading) {
    return (
      <AppShell title="Administration Console">
        <LoadingState />
      </AppShell>
    )
  }

  if (overviewQuery.isError) {
    return (
      <AppShell title="Administration Console">
        <ErrorState
          message={
            overviewQuery.error instanceof Error
              ? overviewQuery.error.message
              : 'Administrator access required'
          }
        />
      </AppShell>
    )
  }

  const ov = overviewQuery.data!

  return (
    <AppShell
      title="Administration Console"
      subtitle="RBAC-protected catalog management, agent telemetry, and audit logs"
    >
      <div className="space-y-6">
        {notice && <SuccessNotice message={notice} />}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <SurfaceCard>
            <div className="text-xs text-slate-400">Students</div>
            <div className="font-mono text-2xl font-bold text-white">{ov.students_count}</div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Career Roles</div>
            <div className="font-mono text-2xl font-bold text-cyan-400">{ov.careers_count}</div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Skills</div>
            <div className="font-mono text-2xl font-bold text-blue-400">{ov.skills_count}</div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Agent Runs</div>
            <div className="font-mono text-2xl font-bold text-violet-400">
              {ov.agent_runs_count}
            </div>
          </SurfaceCard>
          <SurfaceCard>
            <div className="text-xs text-slate-400">Failed Runs</div>
            <div className="font-mono text-2xl font-bold text-rose-400">
              {ov.failed_agent_runs}
            </div>
          </SurfaceCard>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Add Skill to Taxonomy</h2>
            <input
              aria-label="Skill slug"
              value={skillSlug}
              onChange={(e) => setSkillSlug(e.target.value)}
              placeholder="slug (e.g., prompt-eval)"
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
            />
            <input
              aria-label="Skill name"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Skill Name"
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
            />
            <input
              aria-label="Skill category"
              value={skillCategory}
              onChange={(e) => setSkillCategory(e.target.value)}
              placeholder="Category"
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
            />
            <textarea
              aria-label="Skill description"
              rows={2}
              value={skillDesc}
              onChange={(e) => setSkillDesc(e.target.value)}
              placeholder="Competency description..."
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
            />
            <Button
              disabled={!skillSlug || !skillName || createSkillMutation.isPending}
              onClick={() => createSkillMutation.mutate()}
            >
              Create Skill
            </Button>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Recent Agent Executions</h2>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {runsQuery.data?.items.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-lg border border-[#1C2947] bg-[#080E1E] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-medium text-white">{r.agent_name}</div>
                    {r.error_message && <div className="text-rose-400">{r.error_message}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400">{r.latency_ms}ms</span>
                    <Badge variant={r.status === 'completed' ? 'emerald' : 'rose'}>
                      {r.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </div>

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Security & Audit Trail</h2>
          <div className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
            {auditQuery.data?.items.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded border border-slate-400/10 bg-[#080E1E] px-3 py-2"
              >
                <span className="font-mono text-cyan-300">{a.action}</span>
                <span className="text-slate-400">
                  {a.resource_type} • {new Date(a.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>
    </AppShell>
  )
}
