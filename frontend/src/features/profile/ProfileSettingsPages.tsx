import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, Trash2, Upload } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge, Button, ErrorState, LoadingState, SuccessNotice, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import { useAuth } from '@/lib/authContext'
import { supabase } from '@/lib/supabase'
import type { UserPreferences } from '@/types/api'

interface ResumeItem {
  id: string
  file_name: string
  file_size_bytes: number
  parse_status: string
  raw_text_length: number
}

interface ResumeExtractionData {
  id: string
  extracted_skills: Array<{
    skill_slug: string
    skill_name: string
    confidence: number
    evidence_excerpt: string
    verification_tier: string
  }>
  education: Array<{ degree: string; institution: string; year: string }>
  projects: Array<{ title: string; summary: string }>
  experience: Array<{ role: string; organization: string }>
  certifications: string[]
  tools: string[]
  missing_info: string[]
  confirmed_at: string | null
}

export function ProfilePage() {
  const { profile, refreshProfile } = useAuth()
  const qc = useQueryClient()
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [degree, setDegree] = useState(profile?.degree || '')
  const [branch, setBranch] = useState(profile?.branch || '')
  const [githubUrl, setGithubUrl] = useState(profile?.github_url || '')
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolio_url || '')
  const [bio, setBio] = useState(profile?.bio || '')
  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const resumesQuery = useQuery({
    queryKey: ['resumes'],
    queryFn: () => apiRequest<{ items: ResumeItem[] }>('/resumes'),
  })

  const detailQuery = useQuery({
    queryKey: ['resume-detail', selectedResumeId],
    enabled: Boolean(selectedResumeId),
    queryFn: () =>
      apiRequest<{ resume: ResumeItem; extraction: ResumeExtractionData | null }>(
        `/resumes/${selectedResumeId}`,
      ),
  })

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiRequest('/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName,
          degree,
          branch,
          github_url: githubUrl || null,
          portfolio_url: portfolioUrl || null,
          bio,
        }),
      }),
    onSuccess: async () => {
      await refreshProfile()
      setNotice('Profile saved.')
    },
  })

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return apiRequest<ResumeItem>('/resumes/upload', {
        method: 'POST',
        body: fd,
      })
    },
    onSuccess: async (uploaded) => {
      setSelectedResumeId(uploaded.id)
      setNotice(`Uploaded ${uploaded.file_name} securely. Run Gemini extraction next.`)
      await qc.invalidateQueries({ queryKey: ['resumes'] })
    },
  })

  const analyzeMutation = useMutation({
    mutationFn: (resumeId: string) =>
      apiRequest(`/resumes/${resumeId}/analyze`, { method: 'POST' }),
    onSuccess: async () => {
      setNotice('Resume analyzed. Skills saved as ai_inferred for your review.')
      await qc.invalidateQueries({ queryKey: ['resume-detail', selectedResumeId] })
      await qc.invalidateQueries({ queryKey: ['resumes'] })
    },
  })

  const confirmMutation = useMutation({
    mutationFn: (resumeId: string) =>
      apiRequest(`/resumes/${resumeId}/extraction`, {
        method: 'PATCH',
        body: JSON.stringify({ confirm: true }),
      }),
    onSuccess: async () => {
      setNotice('Extraction confirmed.')
      await qc.invalidateQueries({ queryKey: ['resume-detail', selectedResumeId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (resumeId: string) => apiRequest(`/resumes/${resumeId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setSelectedResumeId(null)
      await qc.invalidateQueries({ queryKey: ['resumes'] })
    },
  })

  return (
    <AppShell
      title="Student Profile & Resume Intelligence"
      subtitle="Manage your identity and upload PDF resumes for Gemini-assisted skill mapping"
    >
      <div className="space-y-6">
        {notice && <SuccessNotice message={notice} />}

        <div className="grid gap-6 lg:grid-cols-2">
          <SurfaceCard className="space-y-3">
            <h2 className="text-base font-semibold text-white">Identity &amp; Portfolio Links</h2>
            <div>
              <label htmlFor="profile-fullname" className="mb-1 block text-xs text-slate-300">
                Full Name
              </label>
              <input
                id="profile-fullname"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-degree" className="mb-1 block text-xs text-slate-300">
                  Degree
                </label>
                <input
                  id="profile-degree"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  placeholder="Degree (e.g., B.Tech)"
                  className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
                />
              </div>
              <div>
                <label htmlFor="profile-branch" className="mb-1 block text-xs text-slate-300">
                  Branch
                </label>
                <input
                  id="profile-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="Branch (e.g., CSE)"
                  className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
                />
              </div>
            </div>
            <div>
              <label htmlFor="profile-github" className="mb-1 block text-xs text-slate-300">
                GitHub URL
              </label>
              <input
                id="profile-github"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="GitHub URL"
                className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
              />
            </div>
            <div>
              <label htmlFor="profile-portfolio" className="mb-1 block text-xs text-slate-300">
                Portfolio URL
              </label>
              <input
                id="profile-portfolio"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="Portfolio URL"
                className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
              />
            </div>
            <div>
              <label htmlFor="profile-bio" className="mb-1 block text-xs text-slate-300">
                Technical Bio
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Short technical bio..."
                className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white placeholder:text-slate-400"
              />
            </div>
            <Button
              onClick={() => saveProfileMutation.mutate()}
              disabled={saveProfileMutation.isPending}
            >
              {saveProfileMutation.isPending ? 'Saving...' : 'Save Profile'}
            </Button>
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">Resume Intelligence (PDF)</h2>
              <p className="text-xs text-slate-400">
                Extracted skills are marked as <code>ai_inferred</code> and never treated as
                verified competence until assessed.
              </p>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/40 bg-[#080E1E] p-6 text-center hover:border-cyan-400">
              <Upload className="h-6 w-6 text-cyan-400" />
              <span className="text-xs text-slate-300">
                {uploadMutation.isPending
                  ? 'Uploading & validating PDF...'
                  : 'Click to upload PDF resume (max 10 MB)'}
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) uploadMutation.mutate(f)
                }}
              />
            </label>

            {uploadMutation.isError && (
              <ErrorState
                message={
                  uploadMutation.error instanceof Error
                    ? uploadMutation.error.message
                    : 'Upload failed'
                }
              />
            )}

            <div className="space-y-2">
              {resumesQuery.data?.items.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-lg border border-[#1C2947] bg-[#080E1E] p-3 text-xs"
                >
                  <button
                    onClick={() => setSelectedResumeId(r.id)}
                    className="flex items-center gap-2 text-left text-slate-200 hover:text-cyan-300"
                  >
                    <FileText className="h-4 w-4 text-cyan-400" />
                    <span>{r.file_name}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">{r.parse_status}</Badge>
                    <Button
                      variant="secondary"
                      className="px-2.5 py-1 text-xs"
                      onClick={() => {
                        setSelectedResumeId(r.id)
                        analyzeMutation.mutate(r.id)
                      }}
                      disabled={analyzeMutation.isPending}
                    >
                      Analyze
                    </Button>
                    <button
                      aria-label={`Delete ${r.file_name}`}
                      onClick={() => deleteMutation.mutate(r.id)}
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </div>

        {analyzeMutation.isError && (
          <ErrorState
            message={
              analyzeMutation.error instanceof Error
                ? analyzeMutation.error.message
                : 'Gemini resume extraction failed'
            }
          />
        )}

        {detailQuery.data?.extraction && (
          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Extracted Resume Intelligence Review
                </h2>
                <p className="text-xs text-slate-400">
                  Review extracted entities and confirm accuracy.
                </p>
              </div>
              <Button onClick={() => confirmMutation.mutate(detailQuery.data!.resume.id)}>
                {detailQuery.data.extraction.confirmed_at ? 'Confirmed' : 'Confirm Extraction'}
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase text-slate-400">
                  Mapped Skills (AI Inferred)
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {detailQuery.data.extraction.extracted_skills.map((s, i) => (
                    <Badge key={i} variant="amber">
                      {s.skill_name} ({Math.round(s.confidence * 100)}%)
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase text-slate-400">
                  Missing Information Detected
                </h3>
                <ul className="list-disc pl-4 text-xs text-slate-300">
                  {detailQuery.data.extraction.missing_info.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>
          </SurfaceCard>
        )}
      </div>
    </AppShell>
  )
}

export function SettingsPage() {
  const { profile } = useAuth()
  const [notice, setNotice] = useState<string | null>(null)
  const [hours, setHours] = useState(12)
  const [goals, setGoals] = useState('')

  const prefsQuery = useQuery({
    queryKey: ['my-preferences'],
    queryFn: async () => {
      const p = await apiRequest<UserPreferences>('/profiles/me/preferences')
      setHours(p.weekly_study_hours)
      setGoals(p.career_goals || '')
      return p
    },
  })

  const savePrefs = useMutation({
    mutationFn: () =>
      apiRequest('/profiles/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ weekly_study_hours: hours, career_goals: goals }),
      }),
    onSuccess: () => setNotice('Learning preferences updated.'),
  })

  const triggerPasswordReset = async () => {
    if (!supabase || !profile?.email) {
      setNotice('Configure Supabase credentials to send password reset emails.')
      return
    }
    await supabase.auth.resetPasswordForEmail(profile.email)
    setNotice(`Password reset email sent to ${profile.email}.`)
  }

  if (prefsQuery.isLoading) {
    return (
      <AppShell title="Settings">
        <LoadingState />
      </AppShell>
    )
  }

  return (
    <AppShell title="Workspace Settings" subtitle="Study schedule, goals, and account security">
      <div className="max-w-2xl space-y-6">
        {notice && <SuccessNotice message={notice} />}

        <SurfaceCard className="space-y-4">
          <h2 className="text-base font-semibold text-white">Study Budget & Career Goals</h2>
          <div>
            <label htmlFor="settings-hours" className="mb-1 block text-xs text-slate-300">
              Weekly Study Hours
            </label>
            <input
              id="settings-hours"
              type="number"
              min={1}
              max={80}
              value={hours}
              onChange={(e) => setHours(Number(e.target.value) || 10)}
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="settings-goals" className="mb-1 block text-xs text-slate-300">
              Career Goals
            </label>
            <textarea
              id="settings-goals"
              rows={3}
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              className="w-full rounded-lg border border-[#1C2947] bg-[#080E1E] px-3 py-2 text-sm text-white"
            />
          </div>
          <Button onClick={() => savePrefs.mutate()} disabled={savePrefs.isPending}>
            Save Preferences
          </Button>
        </SurfaceCard>

        <SurfaceCard className="space-y-3">
          <h2 className="text-base font-semibold text-white">Account Security</h2>
          <p className="text-xs text-slate-400">
            Trigger a Supabase Auth password recovery email to {profile?.email}.
          </p>
          <Button variant="secondary" onClick={triggerPasswordReset}>
            Send Password Reset Email
          </Button>
        </SurfaceCard>
      </div>
    </AppShell>
  )
}
