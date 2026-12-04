import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckSquare, Square } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, EmptyState, ErrorState, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import type { StudentProject } from '@/types/api'

interface ProjectTemplate {
  id: string
  title: string
  problem_statement: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  learning_objectives: string[]
  features: string[]
  milestones: Array<{ id: string; title: string; done: boolean }>
  acceptance_criteria: string[]
  suggested_tech: string[]
  deliverables: string[]
}

export function ProjectRecommendationsPage() {
  const navigate = useNavigate()
  const templatesQuery = useQuery({
    queryKey: ['project-templates'],
    queryFn: () => apiRequest<{ items: ProjectTemplate[] }>('/projects/templates'),
  })
  const myProjectsQuery = useQuery({
    queryKey: ['my-projects'],
    queryFn: () => apiRequest<{ items: StudentProject[] }>('/projects'),
  })

  const recommendMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        recommendations: Array<{
          title: string
          problem_statement: string
          difficulty: 'beginner' | 'intermediate' | 'advanced'
          learning_objectives: string[]
          features: string[]
          milestones: string[]
          acceptance_criteria: string[]
          suggested_tech: string[]
          deliverables: string[]
          prerequisite_notes: string[]
        }>
      }>('/projects/recommend', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
  })

  const adoptMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<StudentProject>('/projects/adopt', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (proj) => navigate(`/projects/${proj.id}`),
  })

  return (
    <AppShell
      title="AI Project Generator & Portfolio"
      subtitle="Build evidence-backed portfolio projects aligned to your skill gaps"
    >
      <div className="space-y-6">
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Generate Tailored Project Specs</h2>
            <p className="text-xs text-slate-400">
              Produces beginner, intermediate, and advanced specs with prerequisite warnings.
            </p>
          </div>
          <Button onClick={() => recommendMutation.mutate()} disabled={recommendMutation.isPending}>
            {recommendMutation.isPending ? 'Generating Specs...' : 'Generate AI Recommendations'}
          </Button>
        </SurfaceCard>

        {recommendMutation.isError && (
          <ErrorState
            message={
              recommendMutation.error instanceof Error
                ? recommendMutation.error.message
                : 'Failed to generate recommendations'
            }
          />
        )}

        {recommendMutation.data && (
          <div className="grid gap-4 lg:grid-cols-3">
            {recommendMutation.data.recommendations.map((rec, i) => (
              <SurfaceCard key={i} className="flex flex-col justify-between space-y-3 border-cyan-500/30">
                <div className="space-y-2">
                  <Badge variant="cyan">{rec.difficulty}</Badge>
                  <h3 className="text-base font-semibold text-white">{rec.title}</h3>
                  <p className="text-xs text-slate-300">{rec.problem_statement}</p>
                  {rec.prerequisite_notes.length > 0 && (
                    <div className="rounded bg-amber-500/10 p-2 text-[11px] text-amber-200">
                      Prerequisites: {rec.prerequisite_notes.join('; ')}
                    </div>
                  )}
                </div>
                <Button
                  onClick={() =>
                    adoptMutation.mutate({
                      title: rec.title,
                      difficulty: rec.difficulty,
                      spec: rec,
                    })
                  }
                >
                  Adopt to Workspace
                </Button>
              </SurfaceCard>
            ))}
          </div>
        )}

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Your Active & Completed Projects</h2>
          {!myProjectsQuery.data?.items.length ? (
            <EmptyState
              title="No Adopted Projects Yet"
              description="Adopt an AI recommendation or a curated template below to start tracking milestones."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {myProjectsQuery.data.items.map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="rounded-xl border border-slate-400/15 bg-[#060B18] p-4 hover:border-cyan-400/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{p.title}</span>
                    <Badge variant={p.status === 'completed' ? 'emerald' : 'cyan'}>{p.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{p.difficulty}</p>
                </Link>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Curated Portfolio Templates</h2>
          {templatesQuery.isLoading ? (
            <LoadingState />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {templatesQuery.data?.items.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between space-y-3 rounded-xl border border-slate-400/15 bg-[#060B18] p-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-white">{tpl.title}</h3>
                      <Badge variant="violet">{tpl.difficulty}</Badge>
                    </div>
                    <p className="text-xs text-slate-300">{tpl.problem_statement}</p>
                    <div className="flex flex-wrap gap-1">
                      {tpl.suggested_tech.map((tech) => (
                        <Badge key={tech} variant="neutral">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => adoptMutation.mutate({ template_id: tpl.id })}
                  >
                    Start This Project
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </AppShell>
  )
}

export function ProjectWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>()
  const qc = useQueryClient()
  const [repoUrl, setRepoUrl] = useState('')
  const [demoUrl, setDemoUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const projectQuery = useQuery({
    queryKey: ['project-detail', projectId],
    enabled: Boolean(projectId),
    queryFn: () => apiRequest<StudentProject & { submissions: Array<{ id: string; score: number; repo_url: string }> }>(`/projects/${projectId}`),
  })

  const milestoneMutation = useMutation({
    mutationFn: (milestone_progress: Array<{ id: string; title: string; done: boolean }>) =>
      apiRequest(`/projects/${projectId}/milestones`, {
        method: 'PATCH',
        body: JSON.stringify({ milestone_progress }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project-detail', projectId] }),
  })

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/projects/${projectId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ repo_url: repoUrl || undefined, demo_url: demoUrl || undefined, notes }),
      }),
    onSuccess: async () => {
      setNotice('Project deliverable evaluated and evidence recorded.')
      await qc.invalidateQueries({ queryKey: ['project-detail', projectId] })
    },
  })

  if (projectQuery.isLoading) {
    return (
      <AppShell title="Project Workspace">
        <LoadingState />
      </AppShell>
    )
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <AppShell title="Project Workspace">
        <ErrorState message="Project not found." />
      </AppShell>
    )
  }

  const p = projectQuery.data

  const toggleMilestone = (idx: number) => {
    const next = p.milestone_progress.map((m, i) => (i === idx ? { ...m, done: !m.done } : m))
    milestoneMutation.mutate(next)
  }

  return (
    <AppShell title={p.title} subtitle={`Difficulty: ${p.difficulty} • Status: ${p.status}`}>
      <div className="space-y-6">
        {notice && <SuccessNotice message={notice} />}

        {p.prerequisite_warnings.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Prerequisite Warnings:</strong> {p.prerequisite_warnings.join(' | ')}
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Implementation Milestones</h2>
            <div className="space-y-2">
              {p.milestone_progress.map((m, idx) => (
                <button
                  key={m.id || idx}
                  onClick={() => toggleMilestone(idx)}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-slate-400/15 bg-[#060B18] p-3 text-left text-xs text-slate-200 hover:border-cyan-400/40"
                >
                  {m.done ? (
                    <CheckSquare className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-500" />
                  )}
                  <span className={m.done ? 'line-through text-slate-400' : ''}>{m.title}</span>
                </button>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Submit Deliverable for Evidence</h2>
            <input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="GitHub Repository URL"
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
            />
            <input
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              placeholder="Live Demo URL (optional)"
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
            />
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Architecture notes, test coverage, and acceptance criteria verification..."
              className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
            />
            <Button
              disabled={notes.trim().length < 5 || submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
            >
              {submitMutation.isPending ? 'Submitting...' : 'Submit Project Evidence'}
            </Button>
          </SurfaceCard>
        </div>
      </div>
    </AppShell>
  )
}
