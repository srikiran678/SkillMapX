import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, CheckCircle2, Edit3, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LoadingState, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import type { CareerRole, Skill, UserPreferences } from '@/types/api'

const STEP_LABELS = [
  'Personal Info',
  'Technical Background',
  'Career Interests',
  'Career Goals',
  'Learning Preferences',
  'Profile Summary',
]

const PROGRAMMING_LANGUAGES = [
  'Python',
  'TypeScript',
  'JavaScript',
  'Java',
  'C++',
  'Go',
  'SQL',
  'Kotlin',
]

const CAREER_INTEREST_OPTIONS = [
  'Software Engineering',
  'AI Engineering',
  'Data Science',
  'Full-Stack Development',
  'Backend Development',
  'Cybersecurity',
  'Cloud Computing',
  'DevOps',
  'Mobile Development',
]

const INDUSTRY_OPTIONS = [
  'AI & ML Platforms',
  'Developer Tools & SaaS',
  'FinTech',
  'Cloud Infrastructure',
  'Cybersecurity',
  'EdTech',
  'HealthTech',
]

const LEARNING_METHODS = [
  'Hands-on Projects',
  'Structured Assessments',
  'Official Documentation',
  'Video Walkthroughs',
  'System Design Case Studies',
]

interface OnboardingDraft {
  step: number
  fullName: string
  collegeName: string
  location: string
  degree: string
  department: string
  graduationYear: string
  semester: string
  programmingLanguages: string[]
  programmingExperience: string
  developmentExperience: string
  selectedSkills: Record<string, number>
  projectsText: string
  careerInterests: string[]
  targetCareerId: string
  targetCompaniesText: string
  expectedSalary: string
  preferredIndustries: string[]
  postGradPreference: string
  careerGoals: string
  weeklyStudyHours: number
  preferredMethods: string[]
  learningLevel: string
  preferredLanguage: string
}

export function OnboardingPage() {
  const { profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const draftKey = `skillmap_x_onboarding_draft_${profile?.id || 'anon'}`

  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    try {
      const raw = window.sessionStorage.getItem(draftKey)
      if (raw) return JSON.parse(raw) as OnboardingDraft
    } catch {
      // ignore invalid draft
    }
    return {
      step: 1,
      fullName: profile?.full_name || '',
      collegeName: profile?.college_name || '',
      location: profile?.location || '',
      degree: profile?.degree || 'B.Tech',
      department: profile?.branch || 'Computer Science',
      graduationYear: profile?.graduation_year ? String(profile.graduation_year) : '2027',
      semester: profile?.academic_year || '5th Semester',
      programmingLanguages: ['Python', 'TypeScript'],
      programmingExperience: 'Intermediate',
      developmentExperience: 'Built 1-2 academic or personal projects',
      selectedSkills: {},
      projectsText: '',
      careerInterests: ['Software Engineering', 'AI Engineering'],
      targetCareerId: profile?.target_career_id || '',
      targetCompaniesText: 'Product Engineering Teams, AI Startups',
      expectedSalary: '',
      preferredIndustries: ['AI & ML Platforms', 'Developer Tools & SaaS'],
      postGradPreference: 'Employment',
      careerGoals: '',
      weeklyStudyHours: 12,
      preferredMethods: ['Hands-on Projects', 'Structured Assessments'],
      learningLevel: 'Intermediate',
      preferredLanguage: 'Python',
    }
  })

  useEffect(() => {
    try {
      window.sessionStorage.setItem(draftKey, JSON.stringify(draft))
    } catch {
      // ignore storage quota errors
    }
  }, [draft, draftKey])

  const prefsQuery = useQuery({
    queryKey: ['onboarding-prefs'],
    queryFn: () => apiRequest<UserPreferences>('/profiles/me/preferences'),
  })

  const careersQuery = useQuery({
    queryKey: ['careers'],
    queryFn: () => apiRequest<{ items: CareerRole[] }>('/careers?page_size=50'),
  })

  const skillsQuery = useQuery({
    queryKey: ['skills'],
    queryFn: () => apiRequest<{ items: Skill[] }>('/skills?page_size=100'),
  })

  useEffect(() => {
    const p = prefsQuery.data
    if (!p) return
    setDraft((prev) => ({
      ...prev,
      fullName: prev.fullName || profile?.full_name || '',
      collegeName: prev.collegeName || profile?.college_name || '',
      location: prev.location || profile?.location || '',
      programmingLanguages:
        p.programming_languages && p.programming_languages.length > 0
          ? p.programming_languages
          : prev.programmingLanguages,
      developmentExperience: p.development_experience || prev.developmentExperience,
      preferredLanguage: p.preferred_programming_language || prev.preferredLanguage,
      preferredIndustries:
        p.preferred_industries && p.preferred_industries.length > 0
          ? p.preferred_industries
          : prev.preferredIndustries,
      postGradPreference: p.post_grad_preference || prev.postGradPreference,
      targetSalary: undefined,
      weeklyStudyHours: p.weekly_study_hours || prev.weeklyStudyHours,
    }))
  }, [prefsQuery.data, profile])

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest('/profiles/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          full_name: draft.fullName.trim() || undefined,
          college_name: draft.collegeName.trim() || undefined,
          location: draft.location.trim() || undefined,
          education_level: 'Undergraduate',
          degree: draft.degree.trim() || undefined,
          branch: draft.department.trim() || undefined,
          academic_year: draft.semester.trim() || undefined,
          graduation_year: draft.graduationYear ? Number(draft.graduationYear) : undefined,
          experience_level: draft.learningLevel || draft.programmingExperience,
          development_experience: draft.developmentExperience || undefined,
          programming_languages: draft.programmingLanguages,
          preferred_programming_language: draft.preferredLanguage || undefined,
          weekly_study_hours: draft.weeklyStudyHours,
          target_career_id: draft.targetCareerId || careersQuery.data?.items[0]?.id,
          career_goals: draft.careerGoals.trim() || undefined,
          target_companies: draft.targetCompaniesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          target_salary: draft.expectedSalary.trim() || undefined,
          preferred_industries: draft.preferredIndustries,
          post_grad_preference: draft.postGradPreference || undefined,
          preferred_learning_methods: draft.preferredMethods,
          interests: draft.careerInterests,
          current_projects: draft.projectsText.trim()
            ? draft.projectsText
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map((title) => ({ title }))
            : [],
          skills: Object.entries(draft.selectedSkills).map(([skill_id, self_reported_level]) => ({
            skill_id,
            self_reported_level,
          })),
          generate_ai_recommendations: true,
        }),
      }),
    onSuccess: async () => {
      window.sessionStorage.removeItem(draftKey)
      await refreshProfile()
      navigate('/dashboard')
    },
  })

  if (careersQuery.isLoading || skillsQuery.isLoading) {
    return (
      <AppShell title="Student Onboarding" subtitle="Preparing your 6-step skill & career baseline">
        <LoadingState />
      </AppShell>
    )
  }

  const toggleArrayItem = (
    key: 'programmingLanguages' | 'careerInterests' | 'preferredIndustries' | 'preferredMethods',
    value: string,
  ) => {
    setDraft((prev) => {
      const current = prev[key]
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
      return { ...prev, [key]: next }
    })
  }

  const toggleSkill = (skillId: string) => {
    setDraft((prev) => {
      const next = { ...prev.selectedSkills }
      if (skillId in next) delete next[skillId]
      else next[skillId] = 0.6
      return { ...prev, selectedSkills: next }
    })
  }

  const goStep = (n: number) => setDraft((prev) => ({ ...prev, step: Math.max(1, Math.min(6, n)) }))
  const progressPct = Math.round((draft.step / 6) * 100)
  const selectedCareerTitle =
    careersQuery.data?.items.find((c) => c.id === draft.targetCareerId)?.title ||
    careersQuery.data?.items[0]?.title ||
    'Not selected'

  return (
    <AppShell
      title="Student Onboarding"
      subtitle="Step-by-step skill baseline, goals, and personalized roadmap setup."
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Progress header */}
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Badge variant="violet">Step {draft.step} of 6</Badge>
              <span className="text-sm font-semibold text-white">
                {STEP_LABELS[draft.step - 1]}
              </span>
            </div>
            <span className="font-mono text-xs text-cyan-300">{progressPct}% complete</span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#14203B]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {STEP_LABELS.map((label, idx) => {
              const stepNum = idx + 1
              const active = draft.step === stepNum
              const done = draft.step > stepNum
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => goStep(stepNum)}
                  className={
                    active
                      ? 'rounded-lg border border-violet-400/50 bg-violet-500/15 px-2 py-1.5 text-left text-[11px] font-semibold text-white'
                      : done
                        ? 'rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1.5 text-left text-[11px] font-medium text-cyan-200'
                        : 'rounded-lg border border-[#1C2947] bg-[#080E1E] px-2 py-1.5 text-left text-[11px] text-slate-400 hover:text-slate-200'
                  }
                >
                  <div className="flex items-center gap-1">
                    {done && <Check className="h-3 w-3 text-cyan-400" />}
                    <span>{stepNum}. {label}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </SurfaceCard>

        {submitMutation.isError && (
          <ErrorState
            message={
              submitMutation.error instanceof Error
                ? submitMutation.error.message
                : 'Failed to save onboarding details.'
            }
          />
        )}

        {/* STEP 1: PERSONAL INFORMATION */}
        {draft.step === 1 && (
          <SurfaceCard className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-white">1. Personal Information</h2>
              <p className="text-xs text-slate-400">
                Tell us about your current academic program so assessments and milestones fit your stage.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Full Name</label>
                <input
                  value={draft.fullName}
                  onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">College / University Name</label>
                <input
                  value={draft.collegeName}
                  onChange={(e) => setDraft((p) => ({ ...p, collegeName: e.target.value }))}
                  placeholder="National Institute of Technology"
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Location</label>
                <input
                  value={draft.location}
                  onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Bengaluru, India"
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Degree</label>
                <input
                  value={draft.degree}
                  onChange={(e) => setDraft((p) => ({ ...p, degree: e.target.value }))}
                  placeholder="B.Tech / B.Sc / M.S."
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Department</label>
                <input
                  value={draft.department}
                  onChange={(e) => setDraft((p) => ({ ...p, department: e.target.value }))}
                  placeholder="Computer Science & Engineering"
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Graduation Year</label>
                  <input
                    type="number"
                    min={2020}
                    max={2035}
                    value={draft.graduationYear}
                    onChange={(e) => setDraft((p) => ({ ...p, graduationYear: e.target.value }))}
                    className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Current Semester</label>
                  <input
                    value={draft.semester}
                    onChange={(e) => setDraft((p) => ({ ...p, semester: e.target.value }))}
                    placeholder="5th Semester"
                    className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => goStep(2)}>Continue</Button>
            </div>
          </SurfaceCard>
        )}

        {/* STEP 2: TECHNICAL BACKGROUND */}
        {draft.step === 2 && (
          <SurfaceCard className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-white">2. Technical Background</h2>
              <p className="text-xs text-slate-400">
                Self-reported skills initialize your baseline separately from verified assessment scores.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Programming Languages Known
              </label>
              <div className="flex flex-wrap gap-2">
                {PROGRAMMING_LANGUAGES.map((lang) => {
                  const active = draft.programmingLanguages.includes(lang)
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleArrayItem('programmingLanguages', lang)}
                      className={
                        active
                          ? 'rounded-lg border border-blue-400/50 bg-blue-500/20 px-3 py-1.5 text-xs font-semibold text-white'
                          : 'rounded-lg border border-[#24345A] bg-[#070D1D] px-3 py-1.5 text-xs text-slate-300'
                      }
                    >
                      {lang}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Programming Experience
                </label>
                <select
                  value={draft.programmingExperience}
                  onChange={(e) => setDraft((p) => ({ ...p, programmingExperience: e.target.value }))}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                >
                  <option value="Beginner">Beginner (&lt; 1 year)</option>
                  <option value="Intermediate">Intermediate (1–2 years)</option>
                  <option value="Advanced">Advanced (2+ years)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Development Experience
                </label>
                <select
                  value={draft.developmentExperience}
                  onChange={(e) => setDraft((p) => ({ ...p, developmentExperience: e.target.value }))}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                >
                  <option value="Coursework & exercises">Coursework &amp; exercises</option>
                  <option value="Built 1-2 academic or personal projects">
                    Built 1-2 academic or personal projects
                  </option>
                  <option value="3+ full-stack or deployed projects">
                    3+ full-stack or deployed projects
                  </option>
                  <option value="Internship or open-source contributions">
                    Internship or open-source contributions
                  </option>
                </select>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-slate-300">
                Technical Skills Baseline (Optional)
              </p>
              <div className="grid max-h-60 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {skillsQuery.data?.items.map((s) => {
                  const active = s.id in draft.selectedSkills
                  return (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                        active
                          ? 'border-cyan-400/50 bg-cyan-500/10 text-cyan-100'
                          : 'border-[#1C2947] bg-[#070D1D] text-slate-300'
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
                          value={draft.selectedSkills[s.id]}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              selectedSkills: {
                                ...p.selectedSkills,
                                [s.id]: Number(e.target.value),
                              },
                            }))
                          }
                          className="rounded border border-[#24345A] bg-[#0B1224] px-1.5 py-0.5 text-[11px] text-white"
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
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Previous Projects (One per line, optional)
              </label>
              <textarea
                rows={3}
                value={draft.projectsText}
                onChange={(e) => setDraft((p) => ({ ...p, projectsText: e.target.value }))}
                placeholder="Semantic Notes Search API with FastAPI&#10;Campus Event Scheduler in React & PostgreSQL"
                className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => goStep(1)}>
                Back
              </Button>
              <Button onClick={() => goStep(3)}>Continue</Button>
            </div>
          </SurfaceCard>
        )}

        {/* STEP 3: CAREER INTERESTS */}
        {draft.step === 3 && (
          <SurfaceCard className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-white">3. Career Interests</h2>
              <p className="text-xs text-slate-400">
                Select one or more tracks that interest you. Gemini uses these alongside your skills.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CAREER_INTEREST_OPTIONS.map((interest) => {
                const selected = draft.careerInterests.includes(interest)
                return (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => toggleArrayItem('careerInterests', interest)}
                    className={
                      selected
                        ? 'flex items-center justify-between rounded-xl border border-violet-400/60 bg-violet-600/20 px-4 py-3 text-left text-sm font-semibold text-white'
                        : 'flex items-center justify-between rounded-xl border border-[#1C2947] bg-[#070D1D] px-4 py-3 text-left text-sm text-slate-300 hover:border-blue-400/40'
                    }
                  >
                    <span>{interest}</span>
                    {selected && <CheckCircle2 className="h-4 w-4 text-cyan-400" />}
                  </button>
                )
              })}
            </div>
            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => goStep(2)}>
                Back
              </Button>
              <Button onClick={() => goStep(4)}>Continue</Button>
            </div>
          </SurfaceCard>
        )}

        {/* STEP 4: CAREER GOALS */}
        {draft.step === 4 && (
          <SurfaceCard className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-white">4. Career Goals</h2>
              <p className="text-xs text-slate-400">
                Define your primary target role, companies or environments, and post-graduation direction.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Desired Primary Job Role
                </label>
                <select
                  value={draft.targetCareerId}
                  onChange={(e) => setDraft((p) => ({ ...p, targetCareerId: e.target.value }))}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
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
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Target Companies / Team Types (comma-separated)
                </label>
                <input
                  value={draft.targetCompaniesText}
                  onChange={(e) => setDraft((p) => ({ ...p, targetCompaniesText: e.target.value }))}
                  placeholder="Product Startups, Cloud Platforms"
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Expected Salary Range (Optional personal target)
                </label>
                <input
                  value={draft.expectedSalary}
                  onChange={(e) => setDraft((p) => ({ ...p, expectedSalary: e.target.value }))}
                  placeholder="e.g. Entry-level industry standard"
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Higher Studies or Employment Preference
                </label>
                <select
                  value={draft.postGradPreference}
                  onChange={(e) => setDraft((p) => ({ ...p, postGradPreference: e.target.value }))}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                >
                  <option value="Employment">Full-time Employment / Internships</option>
                  <option value="Higher Studies">Higher Studies (MS / PhD)</option>
                  <option value="Open to Both">Open to Both</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Additional Goal Notes (Optional)
                </label>
                <input
                  value={draft.careerGoals}
                  onChange={(e) => setDraft((p) => ({ ...p, careerGoals: e.target.value }))}
                  placeholder="Prepare for summer AI engineering internships..."
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Preferred Industries
              </label>
              <div className="flex flex-wrap gap-2">
                {INDUSTRY_OPTIONS.map((ind) => {
                  const active = draft.preferredIndustries.includes(ind)
                  return (
                    <button
                      key={ind}
                      type="button"
                      onClick={() => toggleArrayItem('preferredIndustries', ind)}
                      className={
                        active
                          ? 'rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200'
                          : 'rounded-lg border border-[#24345A] bg-[#070D1D] px-3 py-1.5 text-xs text-slate-300'
                      }
                    >
                      {ind}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => goStep(3)}>
                Back
              </Button>
              <Button onClick={() => goStep(5)}>Continue</Button>
            </div>
          </SurfaceCard>
        )}

        {/* STEP 5: LEARNING PREFERENCES */}
        {draft.step === 5 && (
          <SurfaceCard className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-white">5. Learning Preferences</h2>
              <p className="text-xs text-slate-400">
                Customize your weekly study pacing, preferred stack, and mission format.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Available Study Time (hrs/week)
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={draft.weeklyStudyHours}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, weeklyStudyHours: Number(e.target.value) || 10 }))
                  }
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Current Learning Level
                </label>
                <select
                  value={draft.learningLevel}
                  onChange={(e) => setDraft((p) => ({ ...p, learningLevel: e.target.value }))}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                >
                  <option value="Beginner">Beginner / Foundations</option>
                  <option value="Intermediate">Intermediate Builder</option>
                  <option value="Advanced">Advanced / Interview-Ready</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Preferred Programming Language
                </label>
                <select
                  value={draft.preferredLanguage}
                  onChange={(e) => setDraft((p) => ({ ...p, preferredLanguage: e.target.value }))}
                  className="w-full rounded-lg border border-[#24345A] bg-[#070D1D] px-3.5 py-2 text-sm text-white"
                >
                  {PROGRAMMING_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Preferred Learning Methods
              </label>
              <div className="flex flex-wrap gap-2">
                {LEARNING_METHODS.map((method) => {
                  const active = draft.preferredMethods.includes(method)
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => toggleArrayItem('preferredMethods', method)}
                      className={
                        active
                          ? 'rounded-lg border border-violet-400/60 bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-white'
                          : 'rounded-lg border border-[#24345A] bg-[#070D1D] px-3 py-1.5 text-xs text-slate-300'
                      }
                    >
                      {method}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => goStep(4)}>
                Back
              </Button>
              <Button onClick={() => goStep(6)}>Review Summary</Button>
            </div>
          </SurfaceCard>
        )}

        {/* STEP 6: PROFILE SUMMARY & SUBMIT */}
        {draft.step === 6 && (
          <SurfaceCard className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">6. Profile Summary</h2>
                <p className="text-xs text-slate-400">
                  Review your details before initializing your dashboard and Gemini recommendations.
                </p>
              </div>
              <Badge variant="cyan">
                <Sparkles className="h-3 w-3" /> Ready to Initialize
              </Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#1C2947] bg-[#070D1D] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">Personal Info</span>
                  <button
                    type="button"
                    onClick={() => goStep(1)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <dl className="mt-2.5 space-y-1 text-xs text-slate-300">
                  <div>Name: {draft.fullName || 'Not set'}</div>
                  <div>College: {draft.collegeName || 'Not specified'}</div>
                  <div>Program: {draft.degree} — {draft.department} ({draft.semester})</div>
                  <div>Graduation: {draft.graduationYear} • {draft.location || 'Location omitted'}</div>
                </dl>
              </div>

              <div className="rounded-xl border border-[#1C2947] bg-[#070D1D] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-violet-300">Technical Background</span>
                  <button
                    type="button"
                    onClick={() => goStep(2)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <dl className="mt-2.5 space-y-1 text-xs text-slate-300">
                  <div>Languages: {draft.programmingLanguages.join(', ') || 'None selected'}</div>
                  <div>Experience: {draft.programmingExperience} • {draft.developmentExperience}</div>
                  <div>Baseline Skills Selected: {Object.keys(draft.selectedSkills).length}</div>
                </dl>
              </div>

              <div className="rounded-xl border border-[#1C2947] bg-[#070D1D] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-300">Career Interests &amp; Goals</span>
                  <button
                    type="button"
                    onClick={() => goStep(4)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <dl className="mt-2.5 space-y-1 text-xs text-slate-300">
                  <div>Target Role: {selectedCareerTitle}</div>
                  <div>Interests: {draft.careerInterests.join(', ') || 'None'}</div>
                  <div>Direction: {draft.postGradPreference}</div>
                  <div>Industries: {draft.preferredIndustries.join(', ') || 'Open'}</div>
                </dl>
              </div>

              <div className="rounded-xl border border-[#1C2947] bg-[#070D1D] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">Learning Preferences</span>
                  <button
                    type="button"
                    onClick={() => goStep(5)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <dl className="mt-2.5 space-y-1 text-xs text-slate-300">
                  <div>Weekly Budget: {draft.weeklyStudyHours} hours/week</div>
                  <div>Learning Level: {draft.learningLevel}</div>
                  <div>Preferred Language: {draft.preferredLanguage}</div>
                  <div>Methods: {draft.preferredMethods.join(', ') || 'Flexible'}</div>
                </dl>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button variant="secondary" onClick={() => goStep(5)}>
                Back
              </Button>
              <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}>
                {submitMutation.isPending
                  ? 'Saving & Generating Recommendations...'
                  : 'Complete Onboarding'}
              </Button>
            </div>
          </SurfaceCard>
        )}
      </div>
    </AppShell>
  )
}
