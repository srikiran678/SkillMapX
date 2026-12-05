import { useState } from 'react'
import { CheckCircle2, CircleDot, Compass, Sparkles, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui'

interface SampleRole {
  id: string
  label: string
  readiness: number
  compatibility: number
  skills: Array<{ name: string; score: number; status: 'verified' | 'developing' | 'gap' }>
  roadmap: string[]
}

const SAMPLE_ROLES: SampleRole[] = [
  {
    id: 'ai-engineer',
    label: 'AI Engineer',
    readiness: 74,
    compatibility: 86,
    skills: [
      { name: 'Python & Async APIs', score: 88, status: 'verified' },
      { name: 'SQL & Vector Retrieval', score: 79, status: 'verified' },
      { name: 'LLM Structured Evaluation', score: 54, status: 'developing' },
      { name: 'RAG Agent Guardrails', score: 25, status: 'gap' },
    ],
    roadmap: ['Pass LLM Evaluation practical check', 'Ship cited RAG microservice project'],
  },
  {
    id: 'software-engineer',
    label: 'Software Engineer',
    readiness: 81,
    compatibility: 91,
    skills: [
      { name: 'Data Structures & Algorithms', score: 84, status: 'verified' },
      { name: 'Relational Database Design', score: 82, status: 'verified' },
      { name: 'Automated Testing & CI', score: 66, status: 'developing' },
      { name: 'Distributed System Design', score: 38, status: 'gap' },
    ],
    roadmap: ['Complete System Design trade-off rubric', 'Verify integration test coverage milestone'],
  },
  {
    id: 'full-stack',
    label: 'Full-Stack Developer',
    readiness: 78,
    compatibility: 88,
    skills: [
      { name: 'TypeScript & React State', score: 90, status: 'verified' },
      { name: 'REST API Architecture', score: 80, status: 'verified' },
      { name: 'Authentication & RLS Policies', score: 58, status: 'developing' },
      { name: 'Container Deployment & Observability', score: 32, status: 'gap' },
    ],
    roadmap: ['Verify PostgreSQL RLS & auth session lab', 'Deploy end-to-end typed portfolio build'],
  },
]

export function HeroDashboardPreview() {
  const [selectedId, setSelectedId] = useState(SAMPLE_ROLES[0].id)
  const active = SAMPLE_ROLES.find((r) => r.id === selectedId) ?? SAMPLE_ROLES[0]

  return (
    <div className="rounded-2xl border border-[#24345A] bg-[#0B1224]/95 p-4 shadow-elevated sm:p-5">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C2947] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
          </div>
          <span className="text-xs font-medium text-slate-300">
            Student Skill Profile &amp; Readiness Preview
          </span>
        </div>
        <Badge variant="cyan">Illustrative Sample</Badge>
      </div>

      {/* Interactive role selector */}
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Preview career track">
        {SAMPLE_ROLES.map((role) => {
          const isSelected = role.id === active.id
          return (
            <button
              key={role.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(role.id)}
              className={
                isSelected
                  ? 'rounded-lg border border-violet-400/50 bg-violet-600/20 px-2.5 py-1 text-xs font-semibold text-white'
                  : 'rounded-lg border border-[#1C2947] bg-[#080E1E] px-2.5 py-1 text-xs font-medium text-slate-400 hover:text-slate-200'
              }
            >
              {role.label}
            </button>
          )
        })}
      </div>

      {/* Top KPI cards */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Assessment Readiness</span>
            <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-white">{active.readiness}%</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#15203E]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${active.readiness}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Career Compatibility</span>
            <Compass className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-cyan-300">
            {active.compatibility}%
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">Aligned with {active.label}</p>
        </div>
      </div>

      {/* Skill-gap bars */}
      <div className="mt-4 space-y-2.5 rounded-xl border border-[#1C2947] bg-[#080E1E] p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-200">Skill-Gap Visualization</span>
          <span className="text-[11px] text-slate-400">Verified vs Target</span>
        </div>
        {active.skills.map((skill) => (
          <div key={skill.name} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-slate-200">
                {skill.status === 'verified' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                ) : (
                  <CircleDot
                    className={
                      skill.status === 'developing' ? 'h-3.5 w-3.5 text-amber-400' : 'h-3.5 w-3.5 text-rose-400'
                    }
                  />
                )}
                <span>{skill.name}</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums text-slate-300">{skill.score}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#131E38]">
              <div
                className={
                  skill.status === 'verified'
                    ? 'h-full rounded-full bg-cyan-400'
                    : skill.status === 'developing'
                      ? 'h-full rounded-full bg-blue-500'
                      : 'h-full rounded-full bg-violet-500/80'
                }
                style={{ width: `${skill.score}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Mini roadmap strip */}
      <div className="mt-3.5 rounded-xl border border-violet-500/25 bg-violet-600/10 p-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-violet-200">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          <span>Personalized Roadmap Next Steps</span>
        </div>
        <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
          {active.roadmap.map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-cyan-300">0{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
