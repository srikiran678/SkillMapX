import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, EmptyState, ErrorState, LinkButton, LoadingState, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import type { Assessment, Skill } from '@/types/api'

export function AssessmentWorkspacePage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [skillId, setSkillId] = useState(searchParams.get('skill_id') || '')
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate')
  const [activeAssessment, setActiveAssessment] = useState<Assessment | null>(null)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [responses, setResponses] = useState<Record<string, unknown>>({})

  const skillsQuery = useQuery({
    queryKey: ['skills-list'],
    queryFn: () => apiRequest<{ items: Skill[] }>('/skills?page_size=100'),
  })

  const historyQuery = useQuery({
    queryKey: ['assessments-history'],
    queryFn: () => apiRequest<{ items: Assessment[] }>('/assessments'),
  })

  const generateMutation = useMutation({
    mutationFn: async () => {
      const targetSkill = skillId || skillsQuery.data?.items[0]?.id
      const generated = await apiRequest<Assessment>('/assessments/generate', {
        method: 'POST',
        body: JSON.stringify({
          skill_id: targetSkill,
          difficulty,
          question_count: 4,
        }),
      })
      const att = await apiRequest<{ attempt_id: string }>(
        `/assessments/${generated.id}/attempts`,
        { method: 'POST' },
      )
      return { generated, attempt_id: att.attempt_id }
    },
    onSuccess: ({ generated, attempt_id }) => {
      setActiveAssessment(generated)
      setAttemptId(attempt_id)
      setResponses({})
      void historyQuery.refetch()
    },
  })

  const openExisting = async (id: string) => {
    const assessment = await apiRequest<Assessment>(`/assessments/${id}`)
    const att = await apiRequest<{ attempt_id: string }>(`/assessments/${id}/attempts`, {
      method: 'POST',
    })
    setActiveAssessment(assessment)
    setAttemptId(att.attempt_id)
    setResponses({})
  }

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ attempt_id: string }>(`/assessments/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          answers: (activeAssessment?.questions || []).map((q) => ({
            question_id: q.id,
            response: responses[q.id] ?? '',
          })),
        }),
      }),
    onSuccess: (data) => {
      navigate(`/assessments/${data.attempt_id}/results`)
    },
  })

  if (skillsQuery.isLoading) {
    return (
      <AppShell title="Practical Assessment Workspace">
        <LoadingState />
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Practical Skill Assessment Workspace"
      subtitle="Generate AI-authored assessments with deterministic & rubric-grounded grading"
    >
      <div className="space-y-6">
        <SurfaceCard className="space-y-4">
          <h2 className="text-base font-semibold text-white">Generate New Assessment</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              aria-label="Select Skill"
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              className="rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            >
              <option value="">Choose skill (default first)...</option>
              {skillsQuery.data?.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
            <select
              aria-label="Select Difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
              className="rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <Button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
              {generateMutation.isPending ? 'Generating via Gemini...' : 'Generate Assessment'}
            </Button>
          </div>
          {generateMutation.isError && (
            <ErrorState
              message={
                generateMutation.error instanceof Error
                  ? generateMutation.error.message
                  : 'Assessment generation failed'
              }
            />
          )}
        </SurfaceCard>

        {activeAssessment && attemptId && (
          <SurfaceCard className="space-y-5 border-cyan-500/30">
            <div className="flex items-center justify-between">
              <div>
                <Badge variant="cyan">{activeAssessment.difficulty}</Badge>
                <h2 className="mt-1 text-xl font-bold text-white">{activeAssessment.title}</h2>
              </div>
              <Badge variant="violet">In Progress</Badge>
            </div>

            <div className="space-y-4">
              {activeAssessment.questions?.map((q, idx) => (
                <div
                  key={q.id}
                  className="space-y-2.5 rounded-xl border border-[#1C2947] bg-[#080E1E] p-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Question {idx + 1} • {q.question_type}
                    </span>
                    <span className="font-mono">{q.max_score} pts</span>
                  </div>
                  <p className="text-sm font-medium text-white">{q.prompt}</p>

                  {q.question_type === 'mcq' && q.options && (
                    <div className="space-y-1.5 pt-1">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#1C2947] px-3 py-2 text-xs text-slate-200 hover:border-cyan-400/40"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={responses[q.id] === opt}
                            onChange={() => setResponses((prev) => ({ ...prev, [q.id]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {q.question_type === 'multi_select' && q.options && (
                    <div className="space-y-1.5 pt-1">
                      {q.options.map((opt) => {
                        const selected = (responses[q.id] as string[] | undefined) || []
                        const checked = selected.includes(opt)
                        return (
                          <label
                            key={opt}
                            className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#1C2947] px-3 py-2 text-xs text-slate-200"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setResponses((prev) => {
                                  const cur = (prev[q.id] as string[] | undefined) || []
                                  return {
                                    ...prev,
                                    [q.id]: checked ? cur.filter((x) => x !== opt) : [...cur, opt],
                                  }
                                })
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        )
                      })}
                    </div>
                  )}

                  {!['mcq', 'multi_select'].includes(q.question_type) && (
                    <textarea
                      rows={4}
                      value={(responses[q.id] as string) || ''}
                      onChange={(e) => setResponses((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Write your technical answer, pseudocode, or architectural reasoning..."
                      className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] p-3 text-sm text-white"
                    />
                  )}
                </div>
              ))}
            </div>

            {submitMutation.isError && (
              <ErrorState
                message={
                  submitMutation.error instanceof Error
                    ? submitMutation.error.message
                    : 'Submission failed'
                }
              />
            )}

            <div className="flex justify-end">
              <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}>
                {submitMutation.isPending ? 'Evaluating & Recording Evidence...' : 'Submit Assessment'}
              </Button>
            </div>
          </SurfaceCard>
        )}

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Assessment History</h2>
          {!historyQuery.data?.items.length ? (
            <EmptyState
              title="No Assessments Yet"
              description="Generate your first skill assessment above to verify practical competency."
            />
          ) : (
            <div className="space-y-2">
              {historyQuery.data.items.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1C2947] bg-[#080E1E] p-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-white">{a.title}</div>
                    <div className="text-slate-400">
                      {a.skill_name} • {a.difficulty}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.latest_attempt && (
                      <LinkButton
                        to={`/assessments/${a.latest_attempt.id}/results`}
                        variant="ghost"
                        className="min-h-0 px-2 py-1 text-xs text-cyan-300"
                      >
                        Score {a.latest_attempt.percentage}%
                      </LinkButton>
                    )}
                    <Button variant="secondary" onClick={() => openExisting(a.id)} className="px-3 py-1 text-xs">
                      Retake
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </AppShell>
  )
}

export function AssessmentResultsPage() {
  const { attemptId } = useParams<{ attemptId: string }>()
  const resultsQuery = useQuery({
    queryKey: ['attempt-results', attemptId],
    enabled: Boolean(attemptId),
    queryFn: () =>
      apiRequest<{
        attempt_id: string
        title: string
        skill_id: string
        total_score: number
        max_score: number
        percentage: number
        overall_feedback: string
        answers: Array<{
          id: string
          prompt: string
          question_type: string
          is_correct: boolean
          score_awarded: number
          max_score: number
          evaluation_feedback: string
          evaluation_method: string
        }>
      }>(`/assessments/attempts/${attemptId}/results`),
  })

  if (resultsQuery.isLoading) {
    return (
      <AppShell title="Assessment Results">
        <LoadingState />
      </AppShell>
    )
  }

  if (resultsQuery.isError || !resultsQuery.data) {
    return (
      <AppShell title="Assessment Results">
        <ErrorState message="Could not load assessment results." />
      </AppShell>
    )
  }

  const r = resultsQuery.data

  return (
    <AppShell title="Assessment Evaluation Report" subtitle={r.title}>
      <div className="space-y-6">
        <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-400">Verified Assessment Score</div>
            <div className="font-mono text-4xl font-bold text-cyan-400">{r.percentage}%</div>
            <p className="mt-1 text-sm text-slate-300">{r.overall_feedback}</p>
          </div>
          <div className="flex gap-2">
            <LinkButton to={`/skills/${r.skill_id}`} variant="secondary">
              View Evidence
            </LinkButton>
            <LinkButton to="/dashboard">Back to Dashboard</LinkButton>
          </div>
        </SurfaceCard>

        <div className="space-y-3">
          {r.answers.map((ans, idx) => (
            <SurfaceCard key={ans.id} className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Q{idx + 1} • {ans.question_type} • Graded via {ans.evaluation_method}
                </span>
                <Badge variant={ans.is_correct ? 'emerald' : 'amber'}>
                  {ans.score_awarded} / {ans.max_score}
                </Badge>
              </div>
              <p className="text-sm font-medium text-white">{ans.prompt}</p>
              <p className="text-xs text-slate-300">{ans.evaluation_feedback}</p>
            </SurfaceCard>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
