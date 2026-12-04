import { useMemo, useState } from 'react'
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
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type { Skill, SkillMapGraph, SkillMapNode } from '@/types/api'

const STATUS_STYLE: Record<string, { border: string; bg: string; label: string }> = {
  mastered: { border: '#10b981', bg: '#064e3b', label: 'Mastered' },
  developing: { border: '#06b6d4', bg: '#083344', label: 'Developing' },
  missing: { border: '#475569', bg: '#0f172a', label: 'Missing' },
}

export function SkillMapPage() {
  const { profile } = useAuth()
  const [selectedNode, setSelectedNode] = useState<SkillMapNode | null>(null)
  const [onlyCareerRequired, setOnlyCareerRequired] = useState(false)

  const mapQuery = useQuery({
    queryKey: ['skill-map', profile?.target_career_id],
    queryFn: () => apiRequest<SkillMapGraph>('/skill-map'),
  })

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!mapQuery.data) return { flowNodes: [] as Node[], flowEdges: [] as Edge[] }
    const visibleNodes = onlyCareerRequired
      ? mapQuery.data.nodes.filter((n) => n.is_career_required)
      : mapQuery.data.nodes
    const visibleIds = new Set(visibleNodes.map((n) => n.id))

    const nodes: Node[] = visibleNodes.map((n) => {
      const st = STATUS_STYLE[n.status] || STATUS_STYLE.missing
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
          border: `1.5px solid ${n.is_recommended_next ? '#8b5cf6' : st.border}`,
          background: st.bg,
          color: '#f8fafc',
          padding: '8px 10px',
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
  }, [mapQuery.data, onlyCareerRequired])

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
      subtitle="Live database-backed prerequisite DAG and competency states"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="emerald">Mastered (≥80%)</Badge>
            <Badge variant="cyan">Developing (30–79%)</Badge>
            <Badge variant="neutral">Missing (&lt;30%)</Badge>
            <Badge variant="violet">Recommended Next</Badge>
            {mapQuery.data?.is_valid_dag && <Badge variant="blue">DAG Verified</Badge>}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={onlyCareerRequired}
              onChange={(e) => setOnlyCareerRequired(e.target.checked)}
            />
            Show only target career requirements
          </label>
        </div>

        <div className="grid gap-4 lg:grid-cols-4">
          <div className="h-[540px] overflow-hidden rounded-xl border border-slate-400/15 bg-[#090F20] lg:col-span-3">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              onNodeClick={(_, node) => {
                const found = mapQuery.data?.nodes.find((n) => n.id === node.id) || null
                setSelectedNode(found)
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
                Click any skill node in the graph to inspect prerequisites, verification tier, and
                assessment links.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-base font-semibold text-white">{selectedNode.name}</div>
                  <div className="text-slate-400">{selectedNode.category}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="cyan">{selectedNode.status}</Badge>
                  <Badge variant="neutral">{selectedNode.verification_tier}</Badge>
                </div>
                <div className="rounded-lg border border-slate-400/15 bg-[#060B18] p-2.5 font-mono">
                  <div>Verified: {Math.round(selectedNode.verified_proficiency * 100)}%</div>
                  <div>Self-reported: {Math.round(selectedNode.self_reported_level * 100)}%</div>
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  <Link to={`/skills/${selectedNode.id}`}>
                    <Button variant="secondary" className="w-full text-xs">
                      Open Skill Detail
                    </Button>
                  </Link>
                  <Link to={`/assessments?skill_id=${selectedNode.id}`}>
                    <Button className="w-full text-xs">Launch Assessment</Button>
                  </Link>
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
                Prerequisites & Related Skills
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
            <div className="space-y-2 rounded-lg border border-slate-400/15 bg-[#060B18] p-3 text-xs">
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
            <Link to={`/assessments?skill_id=${skill.id}`}>
              <Button className="w-full">Take Practical Assessment</Button>
            </Link>
          </SurfaceCard>
        </div>

        {/* Submit Evidence + Audit History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Submit Competency Evidence</h2>
            <select
              value={evidenceType}
              onChange={(e) => setEvidenceType(e.target.value)}
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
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
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
            />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/username/project"
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
            />
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe what you implemented, tested, and verified..."
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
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
                    className="flex items-center justify-between rounded-lg border border-slate-400/15 bg-[#060B18] p-3 text-xs"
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
