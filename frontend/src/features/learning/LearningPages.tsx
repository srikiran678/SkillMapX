import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, EmptyState, ErrorState, LinkButton, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import type { LearningPlan, LearningTask } from '@/types/api'

export function LearningDashboardPage() {
  const qc = useQueryClient()
  const [cadence, setCadence] = useState<'daily' | 'weekly' | 'monthly'>('weekly')

  const planQuery = useQuery({
    queryKey: ['learning-active'],
    queryFn: () => apiRequest<{ plan: LearningPlan | null; tasks: LearningTask[] }>('/learning/plans/active'),
  })

  const generateMutation = useMutation({
    mutationFn: () =>
      apiRequest('/learning/plans/generate', {
        method: 'POST',
        body: JSON.stringify({ cadence }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['learning-active'] }),
  })

  if (planQuery.isLoading) {
    return (
      <AppShell title="Learning Execution Workspace">
        <LoadingState />
      </AppShell>
    )
  }

  const plan = planQuery.data?.plan
  const tasks = planQuery.data?.tasks || []

  return (
    <AppShell
      title="Autonomous Learning Execution"
      subtitle="Prerequisite-first missions tailored to your assessment outcomes"
    >
      <div className="space-y-6">
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Adaptive Mission Generator</h2>
            <p className="text-xs text-slate-400">
              Choose cadence and regenerate whenever assessments update your skill gaps.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Select learning plan cadence"
              value={cadence}
              onChange={(e) => setCadence(e.target.value as 'daily' | 'weekly' | 'monthly')}
              className="rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            >
              <option value="daily">Daily Plan</option>
              <option value="weekly">Weekly Plan</option>
              <option value="monthly">Monthly Plan</option>
            </select>
            <Button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
              {generateMutation.isPending ? 'Generating...' : 'Generate Plan'}
            </Button>
          </div>
        </SurfaceCard>

        {generateMutation.isError && (
          <ErrorState
            message={
              generateMutation.error instanceof Error
                ? generateMutation.error.message
                : 'Could not generate learning plan'
            }
          />
        )}

        {!plan ? (
          <EmptyState
            title="No Active Learning Plan"
            description="Generate your personalized plan above to receive prioritized missions and reassessment triggers."
          />
        ) : (
          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge variant="cyan">{plan.cadence}</Badge>
                <h3 className="mt-1 text-lg font-bold text-white">{plan.title}</h3>
              </div>
              <Badge variant="emerald">{tasks.filter((t) => t.status === 'completed').length} / {tasks.length} Done</Badge>
            </div>

            <div className="space-y-2.5">
              {tasks.map((t) => (
                <Link
                  key={t.id}
                  to={`/learning/tasks/${t.id}`}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[#1C2947] bg-[#080E1E] p-3.5 hover:border-cyan-400/40 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-cyan-400">#{t.priority_order}</span>
                      <span className="text-sm font-medium text-white">{t.title}</span>
                      <Badge variant="neutral">{t.task_type}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {t.skill_name || 'General'} • {t.estimated_minutes} min • Scheduled{' '}
                      {t.scheduled_date || 'Flexible'}
                    </p>
                  </div>
                  <Badge variant={t.status === 'completed' ? 'emerald' : 'amber'}>{t.status}</Badge>
                </Link>
              ))}
            </div>
          </SurfaceCard>
        )}
      </div>
    </AppShell>
  )
}

export function LearningTaskDetailPage() {
  const { taskId } = useParams<{ taskId: string }>()
  const qc = useQueryClient()
  const [notes, setNotes] = useState('')
  const [artifactUrl, setArtifactUrl] = useState('')
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const taskQuery = useQuery({
    queryKey: ['learning-task', taskId],
    enabled: Boolean(taskId),
    queryFn: () => apiRequest<LearningTask>(`/learning/tasks/${taskId}`),
  })

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/learning/tasks/${taskId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ notes, artifact_url: artifactUrl || undefined }),
      }),
    onSuccess: async () => {
      setSuccessMsg('Submission evaluated, skill evidence recorded, and readiness updated.')
      await qc.invalidateQueries({ queryKey: ['learning-task', taskId] })
    },
  })

  if (taskQuery.isLoading) {
    return (
      <AppShell title="Learning Task">
        <LoadingState />
      </AppShell>
    )
  }

  if (taskQuery.isError || !taskQuery.data) {
    return (
      <AppShell title="Learning Task">
        <ErrorState message="Learning task not found." />
      </AppShell>
    )
  }

  const task = taskQuery.data

  return (
    <AppShell title={task.title} subtitle={`${task.task_type} • ${task.estimated_minutes} minutes`}>
      <div className="space-y-6">
        {successMsg && <SuccessNotice message={successMsg} />}

        <SurfaceCard className="space-y-3">
          <div className="flex items-center justify-between">
            <Badge variant="cyan">{task.skill_name || 'Core Skill'}</Badge>
            <Badge variant={task.status === 'completed' ? 'emerald' : 'amber'}>{task.status}</Badge>
          </div>
          <p className="text-sm text-slate-200">{task.description}</p>
          {task.resources.length > 0 && (
            <div className="pt-2">
              <h3 className="mb-1.5 text-xs font-semibold text-slate-400">Recommended Resources</h3>
              <ul className="space-y-1 text-xs">
                {task.resources.map((r, idx) => (
                  <li key={idx}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-400 hover:underline"
                    >
                      {r.title} ({r.resource_type})
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Submit Practical Exercise Evidence</h2>
          <input
            aria-label="Optional artifact URL"
            value={artifactUrl}
            onChange={(e) => setArtifactUrl(e.target.value)}
            placeholder="Optional GitHub PR / Gist / Demo URL"
            className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
          />
          <textarea
            aria-label="Exercise solution summary"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Summarize your solution, implementation notes, and verification steps..."
            className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
          />
          {submitMutation.isError && (
            <ErrorState
              message={
                submitMutation.error instanceof Error
                  ? submitMutation.error.message
                  : 'Task submission failed'
              }
            />
          )}
          <div className="flex justify-between">
            <LinkButton to="/learning" variant="secondary">
              Back to Plan
            </LinkButton>
            <Button
              disabled={notes.trim().length < 5 || submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
            >
              {submitMutation.isPending ? 'Submitting...' : 'Complete & Record Evidence'}
            </Button>
          </div>
        </SurfaceCard>
      </div>
    </AppShell>
  )
}
