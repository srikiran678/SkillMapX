import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LoadingState, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type { CareerRole, Skill } from '@/types/api'

export function OnboardingPage() {
  const { profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [educationLevel, setEducationLevel] = useState(profile?.education_level || 'Undergraduate')
  const [degree, setDegree] = useState(profile?.degree || 'B.Tech')
  const [branch, setBranch] = useState(profile?.branch || 'Computer Science')
  const [academicYear, setAcademicYear] = useState(profile?.academic_year || '3rd Year')
  const [experienceLevel, setExperienceLevel] = useState('Intermediate')
  const [weeklyStudyHours, setWeeklyStudyHours] = useState(12)
  const [targetCareerId, setTargetCareerId] = useState(profile?.target_career_id || '')
  const [careerGoals, setCareerGoals] = useState('')
  const [selectedMethods, setSelectedMethods] = useState<string[]>(['Hands-on Projects', 'Assessments'])
  const [interestsText, setInterestsText] = useState('AI Systems, Backend APIs')
  const [certsText, setCertsText] = useState('')
  const [projectsText, setProjectsText] = useState('')
  const [selectedSkills, setSelectedSkills] = useState<Record<string, number>>({})

  const careersQuery = useQuery({
    queryKey: ['careers'],
    queryFn: () => apiRequest<{ items: CareerRole[] }>('/careers?page_size=50'),
  })
  const skillsQuery = useQuery({
    queryKey: ['skills'],
    queryFn: () => apiRequest<{ items: Skill[] }>('/skills?page_size=100'),
  })

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest('/profiles/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName || undefined,
          education_level: educationLevel || undefined,
          degree: degree || undefined,
          branch: branch || undefined,
          academic_year: academicYear || undefined,
          experience_level: experienceLevel,
          weekly_study_hours: weeklyStudyHours,
          target_career_id: targetCareerId || careersQuery.data?.items[0]?.id,
          career_goals: careerGoals || undefined,
          preferred_learning_methods: selectedMethods,
          interests: interestsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          existing_certifications: certsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          current_projects: projectsText.trim()
            ? [{ title: projectsText.trim() }]
            : [],
          skills: Object.entries(selectedSkills).map(([skill_id, self_reported_level]) => ({
            skill_id,
            self_reported_level,
          })),
        }),
      }),
    onSuccess: async () => {
      await refreshProfile()
      navigate('/dashboard')
    },
  })

  if (careersQuery.isLoading || skillsQuery.isLoading) {
    return (
      <AppShell title="Guided Onboarding" subtitle="Personalizing your SkillMap X baseline">
        <LoadingState />
      </AppShell>
    )
  }

  const toggleMethod = (method: string) => {
    setSelectedMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method],
    )
  }

  const toggleSkill = (skillId: string) => {
    setSelectedSkills((prev) => {
      const next = { ...prev }
      if (skillId in next) delete next[skillId]
      else next[skillId] = 0.6
      return next
    })
  }

  return (
    <AppShell
      title="Guided Student Onboarding"
      subtitle="Initialize your skill profile. Optional fields can be skipped anytime."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            {[1, 2, 3].map((n) => (
              <Badge key={n} variant={step === n ? 'cyan' : step > n ? 'emerald' : 'neutral'}>
                Step {n} of 3
              </Badge>
            ))}
          </div>
          <Button variant="ghost" onClick={() => submitMutation.mutate()}>
            Skip optional & finish
          </Button>
        </div>

        {submitMutation.isError && (
          <ErrorState
            message={
              submitMutation.error instanceof Error
                ? submitMutation.error.message
                : 'Onboarding save failed'
            }
          />
        )}

        {step === 1 && (
          <SurfaceCard className="space-y-4">
            <h2 className="text-lg font-semibold text-white">1. Academic & Experience Context</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Education Level</label>
                <input
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Degree</label>
                <input
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Branch / Major</label>
                <input
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Academic Year</label>
                <input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Programming Experience</label>
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                >
                  <option value="Beginner">Beginner (&lt; 1 year)</option>
                  <option value="Intermediate">Intermediate (1–2 years)</option>
                  <option value="Advanced">Advanced (2+ years)</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setStep(2)}>Continue</Button>
            </div>
          </SurfaceCard>
        )}

        {step === 2 && (
          <SurfaceCard className="space-y-4">
            <h2 className="text-lg font-semibold text-white">2. Career Goal & Learning Preferences</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-300">Target Career Path</label>
                <select
                  value={targetCareerId}
                  onChange={(e) => setTargetCareerId(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                >
                  <option value="">Select target career...</option>
                  {careersQuery.data?.items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Available Study Hours / Week
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={weeklyStudyHours}
                  onChange={(e) => setWeeklyStudyHours(Number(e.target.value) || 10)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Interests (comma-separated)</label>
                <input
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-300">Career Goals (Optional)</label>
                <textarea
                  rows={2}
                  value={careerGoals}
                  onChange={(e) => setCareerGoals(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                  placeholder="Land an AI Engineer internship or build production LLM apps..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Current Projects (Optional)
                </label>
                <input
                  value={projectsText}
                  onChange={(e) => setProjectsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Existing Certifications (Optional)
                </label>
                <input
                  value={certsText}
                  onChange={(e) => setCertsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-400/20 bg-[#060B18] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs text-slate-300">Preferred Learning Methods</p>
              <div className="flex flex-wrap gap-2">
                {['Hands-on Projects', 'Assessments', 'Official Docs', 'Video Walkthroughs'].map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleMethod(m)}
                      className={`rounded-lg border px-3 py-1.5 text-xs ${
                        selectedMethods.includes(m)
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                          : 'border-slate-600/40 bg-[#060B18] text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={() => setStep(3)}>Continue</Button>
            </div>
          </SurfaceCard>
        )}

        {step === 3 && (
          <SurfaceCard className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                3. Self-Reported Baseline Skills (Optional)
              </h2>
              <p className="text-xs text-slate-400">
                Note: Self-reported skills are tracked separately and do not count as verified
                competence until proven by assessments or evidence.
              </p>
            </div>
            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {skillsQuery.data?.items.map((s) => {
                const active = s.id in selectedSkills
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                      active
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-400/15 bg-[#060B18] text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSkill(s.id)}
                      className="text-left font-medium"
                    >
                      {s.name}
                    </button>
                    {active && (
                      <select
                        aria-label={`Level for ${s.name}`}
                        value={selectedSkills[s.id]}
                        onChange={(e) =>
                          setSelectedSkills((prev) => ({
                            ...prev,
                            [s.id]: Number(e.target.value),
                          }))
                        }
                        className="rounded border border-slate-500/40 bg-[#0D1526] px-1.5 py-0.5 text-[11px]"
                      >
                        <option value={0.3}>Beginner</option>
                        <option value={0.6}>Intermediate</option>
                        <option value={0.85}>Advanced</option>
                      </select>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}>
                {submitMutation.isPending ? 'Saving Baseline...' : 'Complete Onboarding'}
              </Button>
            </div>
          </SurfaceCard>
        )}
      </div>
    </AppShell>
  )
}
