import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Globe, Search, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LinkButton, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type { CareerRole, Skill, SkillMapGraph, SkillMapNode } from '@/types/api'

const STATUS_STYLE: Record<string, { border: string; bg: string; label: string }> = {
  mastered: { border: '#10b981', bg: '#064e3b', label: 'Mastered' },
  developing: { border: '#06b6d4', bg: '#083344', label: 'Developing' },
  missing: { border: '#475569', bg: '#0f172a', label: 'Missing' },
}

export function SkillMapPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [selectedCareerId, setSelectedCareerId] = useState<string>(profile?.target_career_id || '')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [onlyCareerRequired, setOnlyCareerRequired] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'all' | 'mastered' | 'developing' | 'missing' | 'next'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selfReportLevel, setSelfReportLevel] = useState(0.6)
  const [mapNotice, setMapNotice] = useState<string | null>(null)

  const careersQuery = useQuery({
    queryKey: ['careers'],
    queryFn: () => apiRequest<{ items: CareerRole[] }>('/careers?page_size=50'),
  })

  const effectiveCareerId = selectedCareerId || profile?.target_career_id || ''

  const mapQuery = useQuery({
    queryKey: ['skill-map', effectiveCareerId],
    queryFn: () =>
      apiRequest<SkillMapGraph>(
        effectiveCareerId ? `/skill-map?career_id=${encodeURIComponent(effectiveCareerId)}` : '/skill-map',
      ),
  })

  const selfReportMutation = useMutation({
    mutationFn: ({ skillId, level }: { skillId: string; level: number }) =>
      apiRequest(`/skills/me/${skillId}`, {
        method: 'PUT',
        body: JSON.stringify({ self_reported_level: level }),
      }),
    onSuccess: async () => {
      setMapNotice('Self-reported skill baseline saved on your skill map.')
      await qc.invalidateQueries({ queryKey: ['skill-map'] })
    },
  })

  const syncMarketMutation = useMutation({
    mutationFn: (careerId: string) =>
      apiRequest<{ career_title: string; postings_scanned: number; added_to_role_count: number }>(
        `/careers/${careerId}/sync-market-skills`,
        { method: 'POST' },
      ),
    onSuccess: async (res) => {
      setMapNotice(
        `Synced ${res.postings_scanned} live postings for ${res.career_title}; ${res.added_to_role_count} demanding skills added to graph.`,
      )
      await qc.invalidateQueries({ queryKey: ['skill-map'] })
    },
  })

  const nodeById = useMemo(() => {
    const m = new Map<string, SkillMapNode>()
    for (const n of mapQuery.data?.nodes || []) m.set(n.id, n)
    return m
  }, [mapQuery.data])

  const selectedNode = useMemo(() => {
    if (!mapQuery.data?.nodes.length) return null
    if (selectedNodeId && nodeById.has(selectedNodeId)) {
      return nodeById.get(selectedNodeId) || null
    }
    return (
      mapQuery.data.nodes.find((n) => n.is_recommended_next) ||
      mapQuery.data.nodes.find((n) => n.is_career_required) ||
      mapQuery.data.nodes[0] ||
      null
    )
  }, [mapQuery.data, nodeById, selectedNodeId])

  useEffect(() => {
    if (selectedNode) {
      setSelfReportLevel(selectedNode.self_reported_level > 0 ? selectedNode.self_reported_level : 0.6)
    }
  }, [selectedNode])

  const counts = useMemo(() => {
    const nodes = mapQuery.data?.nodes || []
    return {
      total: nodes.length,
      mastered: nodes.filter((n) => n.status === 'mastered').length,
      developing: nodes.filter((n) => n.status === 'developing').length,
      missing: nodes.filter((n) => n.status === 'missing').length,
      next: nodes.filter((n) => n.is_recommended_next).length,
    }
  }, [mapQuery.data])

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!mapQuery.data) return { flowNodes: [] as Node[], flowEdges: [] as Edge[] }
    const q = searchQuery.trim().toLowerCase()
    const visibleNodes = mapQuery.data.nodes.filter((n) => {
      if (onlyCareerRequired && !n.is_career_required) return false
      if (statusFilter === 'next' && !n.is_recommended_next) return false
      if (statusFilter !== 'all' && statusFilter !== 'next' && n.status !== statusFilter) return false
      if (q && !n.name.toLowerCase().includes(q) && !n.category.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
    const visibleIds = new Set(visibleNodes.map((n) => n.id))

    const nodes: Node[] = visibleNodes.map((n) => {
      const st = STATUS_STYLE[n.status] || STATUS_STYLE.missing
      const isSelected = selectedNode?.id === n.id
      return {
        id: n.id,
        position: n.position,
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{n.name}</span>
                {n.is_recommended_next && (
                  <span className="rounded bg-violet-500/30 px-1.5 py-0.5 text-[9px] font-semibold text-violet-200">
                    NEXT
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-300">
                <span>{n.category}</span>
                <span className="font-mono">{Math.round(n.verified_proficiency * 100)}%</span>
              </div>
            </div>
          ),
        },
        style: {
          width: 230,
          borderRadius: 10,
          border: isSelected
            ? '2px solid #ffffff'
            : `1.5px solid ${n.is_recommended_next ? '#8b5cf6' : st.border}`,
          background: st.bg,
          color: '#f8fafc',
          padding: '8px 10px',
          boxShadow: isSelected ? '0 0 0 3px rgba(59, 130, 246, 0.35)' : undefined,
        },
      }
    })

    const edges: Edge[] = mapQuery.data.edges
      .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
      .map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        animated: e.relationship_type === 'prerequisite',
        style: {
          stroke: e.relationship_type === 'prerequisite' ? '#22d3ee' : '#64748b',
          strokeDasharray: e.relationship_type === 'related' ? '4 4' : undefined,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: e.relationship_type === 'prerequisite' ? '#22d3ee' : '#64748b',
        },
      }))

    return { flowNodes: nodes, flowEdges: edges }
  }, [mapQuery.data, onlyCareerRequired, searchQuery, selectedNode, statusFilter])

  if (mapQuery.isLoading) {
    return (
      <AppShell title="Skill Intelligence Map">
        <LoadingState />
      </AppShell>
    )
  }

  if (mapQuery.isError) {
    return (
      <AppShell title="Skill Intelligence Map">
        <ErrorState
          message={
            mapQuery.error instanceof Error ? mapQuery.error.message : 'Failed to load skill graph'
          }
          onRetry={() => mapQuery.refetch()}
        />
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Skill Intelligence Map"
      subtitle="Interactive prerequisite DAG, career requirements overlay, and quick baseline controls"
    >
      <div className="space-y-4">
        {mapNotice && <SuccessNotice message={mapNotice} />}

        {/* Interactive Controls Strip */}
        <SurfaceCard className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="emerald">Mastered (≥80%): {counts.mastered}</Badge>
              <Badge variant="cyan">Developing (30–79%): {counts.developing}</Badge>
              <Badge variant="neutral">Missing (&lt;30%): {counts.missing}</Badge>
              <Badge variant="violet">Recommended Next: {counts.next}</Badge>
              {mapQuery.data?.is_valid_dag && <Badge variant="blue">DAG Verified</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Inspect career role requirements"
                value={effectiveCareerId}
                onChange={(e) => {
                  setSelectedCareerId(e.target.value)
                  setSelectedNodeId(null)
                }}
                className="rounded-lg border border-[#24345A] bg-[#070D1D] px-3 py-1.5 text-xs text-white"
              >
                <option value="">Default Target Career</option>
                {careersQuery.data?.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyCareerRequired}
                  onChange={(e) => setOnlyCareerRequired(e.target.checked)}
                />
                Target role skills only
              </label>

              {effectiveCareerId && (
                <Button
                  variant="secondary"
                  className="px-2.5 py-1 text-xs"
                  disabled={syncMarketMutation.isPending}
                  onClick={() => syncMarketMutation.mutate(effectiveCareerId)}
                >
                  <Globe className="h-3.5 w-3.5 text-cyan-400" />
                  {syncMarketMutation.isPending ? 'Syncing Online...' : 'Sync Live Demand'}
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1C2947] pt-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                aria-label="Search skill or category"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search skill or category..."
                className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-400"
              />
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter skill map nodes">
              {(
                [
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'next', label: `Next (${counts.next})` },
                  { id: 'mastered', label: 'Mastered' },
                  { id: 'developing', label: 'Developing' },
                  { id: 'missing', label: 'Missing' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={
                    statusFilter === tab.id
                      ? 'rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-2.5 py-1 text-xs font-semibold text-white'
                      : 'rounded-lg border border-[#24345A] bg-[#070D1D] px-2.5 py-1 text-xs text-slate-300 hover:text-white'
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {mapQuery.data && mapQuery.data.recommended_next_skill_ids.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#1C2947] pt-2.5 text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-violet-300">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                Unlocked Next:
              </span>
              {mapQuery.data.recommended_next_skill_ids.slice(0, 6).map((sid) => {
                const sn = nodeById.get(sid)
                if (!sn) return null
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(sid)
                      setMapNotice(null)
                    }}
                    className="rounded-md border border-violet-500/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25"
                  >
                    {sn.name}
                  </button>
                )
              })}
            </div>
          )}
        </SurfaceCard>

        <div className="grid gap-4 lg:grid-cols-4">
          <div className="h-[540px] overflow-hidden rounded-xl border border-[#1C2947] bg-[#090F20] lg:col-span-3">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id)
                setMapNotice(null)
              }}
            >
              <Background color="#1e293b" gap={20} />
              <Controls />
              <MiniMap
                nodeColor="#06b6d4"
                maskColor="rgba(6, 11, 24, 0.75)"
                style={{ backgroundColor: '#0D1526' }}
              />
            </ReactFlow>
          </div>

          <SurfaceCard className="space-y-4">
            <h2 className="text-sm font-semibold text-white">Skill Inspector</h2>
            {!selectedNode ? (
              <p className="text-xs text-slate-400">
                No matching nodes visible. Adjust search or status filters.
              </p>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div>
                  <div className="text-base font-semibold text-white">{selectedNode.name}</div>
                  <div className="text-slate-400">
                    {selectedNode.category} • {selectedNode.difficulty}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={selectedNode.status === 'mastered' ? 'emerald' : 'cyan'}>
                    {selectedNode.status}
                  </Badge>
                  <Badge variant="neutral">{selectedNode.verification_tier}</Badge>
                  {selectedNode.is_recommended_next && (
                    <Badge variant="violet">Unlocked Next</Badge>
                  )}
                </div>

                <div className="space-y-1 rounded-lg border border-[#1C2947] bg-[#080E1E] p-3 font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Verified:</span>
                    <span className="text-cyan-300">
                      {Math.round(selectedNode.verified_proficiency * 100)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Self-reported:</span>
                    <span className="text-slate-200">
                      {Math.round(selectedNode.self_reported_level * 100)}%
                    </span>
                  </div>
                  {selectedNode.recommended_proficiency !== null && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Target goal:</span>
                      <span className="text-violet-300">
                        {Math.round(selectedNode.recommended_proficiency * 100)}%
                      </span>
                    </div>
                  )}
                </div>

                {selectedNode.prerequisite_ids.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-300">Prerequisites:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.prerequisite_ids.map((pid) => {
                        const pn = nodeById.get(pid)
                        if (!pn) return null
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => setSelectedNodeId(pid)}
                            className="rounded border border-[#24345A] bg-[#070D1D] px-2 py-0.5 text-[11px] text-cyan-300 hover:border-cyan-400/50"
                          >
                            {pn.name} ({Math.round(pn.verified_proficiency * 100)}%)
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2 rounded-lg border border-[#1C2947] bg-[#080E1E] p-3">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Update Self-Reported Baseline
                  </label>
                  <div className="flex gap-2">
                    <select
                      aria-label="Self-reported skill baseline"
                      value={selfReportLevel}
                      onChange={(e) => setSelfReportLevel(Number(e.target.value))}
                      className="flex-1 rounded border border-[#24345A] bg-[#070D1D] px-2 py-1 text-xs text-white"
                    >
                      <option value={0.3}>Beginner (30%)</option>
                      <option value={0.6}>Intermediate (60%)</option>
                      <option value={0.85}>Advanced (85%)</option>
                    </select>
                    <Button
                      variant="secondary"
                      className="px-2.5 py-1 text-xs"
                      disabled={selfReportMutation.isPending}
                      onClick={() =>
                        selfReportMutation.mutate({
                          skillId: selectedNode.id,
                          level: selfReportLevel,
                        })
                      }
                    >
                      {selfReportMutation.isPending ? '...' : 'Save'}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <LinkButton to={`/assessments?skill_id=${selectedNode.id}`} className="w-full text-xs">
                    Launch Practical Assessment
                  </LinkButton>
                  <LinkButton
                    to={`/skills/${selectedNode.id}`}
                    variant="secondary"
                    className="w-full text-xs"
                  >
                    Open Skill Detail &amp; Evidence
                  </LinkButton>
                </div>
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </AppShell>
  )
}

export function SkillDetailPage() {
  const { skillId } = useParams<{ skillId: string }>()
  const qc = useQueryClient()
  const [evidenceType, setEvidenceType] = useState('github_project')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const detailQuery = useQuery({
    queryKey: ['skill-detail', skillId],
    enabled: Boolean(skillId),
    queryFn: () =>
      apiRequest<{
        skill: Skill
        prerequisites: Array<{ id: string; name: string; relationship_type: string }>
        student_state: {
          self_reported_level: number
          verified_proficiency: number
          confidence_score: number
          verification_tier: string
        } | null
        evidence: Array<{
          id: string
          evidence_type: string
          score: number
          verification_status: string
          verification_tier: string
          created_at: string
        }>
      }>(`/skills/${skillId}`),
  })

  const evidenceMutation = useMutation({
    mutationFn: () =>
      apiRequest('/evidence', {
        method: 'POST',
        body: JSON.stringify({
          skill_id: skillId,
          evidence_type: evidenceType,
          title,
          url: url || undefined,
          notes,
          self_score: 0.75,
        }),
      }),
    onSuccess: async () => {
      setTitle('')
      setUrl('')
      setNotes('')
      setNotice('Evidence recorded and verified proficiency updated.')
      await qc.invalidateQueries({ queryKey: ['skill-detail', skillId] })
    },
  })

  if (detailQuery.isLoading) {
    return (
      <AppShell title="Skill Detail">
        <LoadingState />
      </AppShell>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <AppShell title="Skill Detail">
        <ErrorState message="Could not load skill detail." />
      </AppShell>
    )
  }

  const { skill, prerequisites, student_state, evidence } = detailQuery.data

  return (
    <AppShell title={skill.name} subtitle={`${skill.category} • ${skill.difficulty}`}>
      <div className="space-y-6">
        {notice && <SuccessNotice message={notice} />}

        <div className="grid gap-6 lg:grid-cols-3">
          <SurfaceCard className="space-y-4 lg:col-span-2">
            <h2 className="text-base font-semibold text-white">Competency Overview</h2>
            <p className="text-sm text-slate-300">{skill.description}</p>
            {skill.career_relevance && (
              <p className="text-xs text-cyan-300">Career relevance: {skill.career_relevance}</p>
            )}

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Prerequisites &amp; Related Skills
              </h3>
              <div className="flex flex-wrap gap-2">
                {prerequisites.length === 0 ? (
                  <span className="text-xs text-slate-400">No prerequisites required.</span>
                ) : (
                  prerequisites.map((p) => (
                    <Link key={p.id} to={`/skills/${p.id}`}>
                      <Badge variant="cyan">
                        {p.name} ({p.relationship_type})
                      </Badge>
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Assessment Criteria
              </h3>
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
                {skill.assessment_criteria.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Your Competency State</h2>
            <div className="space-y-2 rounded-lg border border-[#1C2947] bg-[#080E1E] p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Verified Proficiency</span>
                <span className="font-mono font-semibold text-cyan-400">
                  {Math.round((student_state?.verified_proficiency || 0) * 100)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Confidence Score</span>
                <span className="font-mono text-violet-300">
                  {student_state?.confidence_score || 0}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Verification Tier</span>
                <Badge variant="cyan">{student_state?.verification_tier || 'unassessed'}</Badge>
              </div>
            </div>
            <LinkButton to={`/assessments?skill_id=${skill.id}`} className="w-full">
              Take Practical Assessment
            </LinkButton>
          </SurfaceCard>
        </div>

        {/* Submit Evidence + Audit History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Submit Competency Evidence</h2>
            <select
              aria-label="Evidence type"
              value={evidenceType}
              onChange={(e) => setEvidenceType(e.target.value)}
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            >
              <option value="github_project">GitHub Project</option>
              <option value="portfolio_link">Portfolio Link</option>
              <option value="certification">Certification</option>
              <option value="practical_assignment">Practical Assignment</option>
              <option value="project_demo">Project Demo</option>
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Evidence title (e.g., FastAPI JWT Auth Repo)"
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/username/project"
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            />
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe what you implemented, tested, and verified..."
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            />
            {evidenceMutation.isError && (
              <ErrorState
                message={
                  evidenceMutation.error instanceof Error
                    ? evidenceMutation.error.message
                    : 'Failed to submit evidence'
                }
              />
            )}
            <Button
              disabled={!title.trim() || evidenceMutation.isPending}
              onClick={() => evidenceMutation.mutate()}
            >
              {evidenceMutation.isPending ? 'Recording...' : 'Record Evidence'}
            </Button>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Evidence Audit Trail</h2>
            {evidence.length === 0 ? (
              <p className="text-xs text-slate-400">No evidence recorded for this skill yet.</p>
            ) : (
              <div className="space-y-2">
                {evidence.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between rounded-lg border border-[#1C2947] bg-[#080E1E] p-3 text-xs"
                  >
                    <div>
                      <div className="font-medium text-white">{e.evidence_type}</div>
                      <div className="text-slate-400">{e.verification_tier}</div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-cyan-400">{e.score}%</div>
                      <Badge variant="emerald">{e.verification_status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </AppShell>
  )
}
