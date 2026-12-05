import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, Cpu, Layers } from 'lucide-react'
import { Badge, SurfaceCard } from '@/components/ui'
import { apiRequest } from '@/lib/api'
import type { CareerRole } from '@/types/api'

interface CareerShowcaseMeta {
  slug: string
  title: string
  category: string
  description: string
  skills: string[]
  technologies: string[]
  difficulty: 'Beginner to Intermediate' | 'Intermediate' | 'Intermediate to Advanced'
  milestones: string[]
}

const FALLBACK_CAREERS: CareerShowcaseMeta[] = [
  {
    slug: 'software-engineer',
    title: 'Software Engineer',
    category: 'Software Engineering',
    description: 'Design maintainable systems, algorithms, automated tests, and production applications.',
    skills: ['Data Structures & Algorithms', 'System Design', 'Testing & QA', 'SQL & PostgreSQL'],
    technologies: ['Python', 'TypeScript', 'PostgreSQL', 'Git'],
    difficulty: 'Intermediate',
    milestones: ['Verify DSA fundamentals', 'Complete automated testing check', 'Ship modular API project'],
  },
  {
    slug: 'ai-engineer',
    title: 'AI Engineer',
    category: 'Artificial Intelligence',
    description: 'Build reliable LLM applications, retrieval pipelines, and schema-validated evaluation workflows.',
    skills: ['Python Programming', 'LLM Engineering', 'RAG & Agentic Workflows', 'FastAPI'],
    technologies: ['Google Gemini', 'Python', 'FastAPI', 'Vector DBs'],
    difficulty: 'Intermediate to Advanced',
    milestones: ['Verify Python async APIs', 'Pass structured prompting check', 'Deploy evaluated RAG app'],
  },
  {
    slug: 'data-scientist',
    title: 'Data Scientist',
    category: 'Data & Analytics',
    description: 'Turn messy datasets into statistical models, validated predictions, and decision insights.',
    skills: ['Probability & Statistics', 'Supervised ML', 'SQL & PostgreSQL', 'Data Visualization'],
    technologies: ['Python', 'pandas', 'scikit-learn', 'SQL'],
    difficulty: 'Intermediate',
    milestones: ['Verify statistical inference', 'Evaluate baseline ML model', 'Publish reproducible notebook'],
  },
  {
    slug: 'full-stack-developer',
    title: 'Full-Stack Developer',
    category: 'Web Engineering',
    description: 'Deliver responsive user interfaces backed by secure APIs, databases, and authentication.',
    skills: ['TypeScript', 'React', 'FastAPI / REST APIs', 'Database Design & RLS'],
    technologies: ['React', 'TypeScript', 'Tailwind CSS', 'PostgreSQL'],
    difficulty: 'Beginner to Intermediate',
    milestones: ['Verify TypeScript & React state', 'Build authenticated CRUD API', 'Ship full-stack app'],
  },
  {
    slug: 'backend-developer',
    title: 'Backend Developer',
    category: 'Web Engineering',
    description: 'Architect low-latency APIs, data schemas, security boundaries, and background jobs.',
    skills: ['SQL & PostgreSQL', 'REST API Architecture', 'System Design', 'AppSec / OWASP'],
    technologies: ['Python', 'FastAPI', 'PostgreSQL', 'Docker'],
    difficulty: 'Intermediate',
    milestones: ['Verify relational schema indexing', 'Implement rate limiting & auth', 'Load-test API service'],
  },
  {
    slug: 'cybersecurity-engineer',
    title: 'Cybersecurity Engineer',
    category: 'Security & Infrastructure',
    description: 'Defend applications and networks through threat modeling, AppSec audits, and detection.',
    skills: ['AppSec & OWASP Top 10', 'OS & Networking', 'Network Security & SOC', 'Linux CLI'],
    technologies: ['Linux', 'TLS / OAuth2', 'OWASP ZAP', 'PostgreSQL RLS'],
    difficulty: 'Intermediate to Advanced',
    milestones: ['Audit OWASP Top 10 vectors', 'Verify networking & TLS check', 'Complete hardening lab'],
  },
  {
    slug: 'cloud-engineer',
    title: 'Cloud Engineer',
    category: 'Security & Infrastructure',
    description: 'Provision resilient cloud infrastructure, IAM boundaries, containers, and observability.',
    skills: ['Cloud Fundamentals', 'Containers & Docker', 'OS & Networking', 'CI/CD & IaC'],
    technologies: ['Docker', 'Terraform', 'Linux', 'Cloud IAM'],
    difficulty: 'Intermediate',
    milestones: ['Verify Linux & TCP/IP basics', 'Build multi-stage Docker image', 'Deploy IaC stack'],
  },
  {
    slug: 'devops-engineer',
    title: 'DevOps Engineer',
    category: 'Security & Infrastructure',
    description: 'Automate build pipelines, deployment rollbacks, telemetry, and release reliability.',
    skills: ['Git & Linux CLI', 'CI/CD & IaC', 'Containers & Docker', 'Testing & QA'],
    technologies: ['GitHub Actions', 'Docker', 'Prometheus', 'Linux'],
    difficulty: 'Intermediate to Advanced',
    milestones: ['Automate CI lint & test gates', 'Containerize backend workflow', 'Verify rollback runbook'],
  },
  {
    slug: 'mobile-app-developer',
    title: 'Mobile App Developer',
    category: 'Web Engineering',
    description: 'Craft smooth iOS and Android experiences with clean offline state and API sync.',
    skills: ['Mobile Architecture', 'TypeScript', 'Kotlin / Mobile OOP', 'Testing & QA'],
    technologies: ['React Native', 'Flutter', 'Kotlin', 'REST APIs'],
    difficulty: 'Beginner to Intermediate',
    milestones: ['Build responsive multi-screen flow', 'Verify API offline caching', 'Publish UI test suite'],
  },
  {
    slug: 'ai-agent-developer',
    title: 'AI Agent Developer',
    category: 'Artificial Intelligence',
    description: 'Engineer multi-step tool-calling agents with guardrails, memory, and verification suites.',
    skills: ['LLM Engineering', 'RAG & Agents', 'Python Programming', 'System Design'],
    technologies: ['Google Gemini', 'Function Calling', 'Python', 'Eval Suites'],
    difficulty: 'Intermediate to Advanced',
    milestones: ['Verify tool schema validation', 'Add prompt-injection guardrails', 'Benchmark task reliability'],
  },
]

const CATEGORIES = ['All', 'Artificial Intelligence', 'Software Engineering', 'Web Engineering', 'Data & Analytics', 'Security & Infrastructure']

export function CareerExplorerSection() {
  const [selectedCategory, setSelectedCategory] = useState('All')

  const careersQuery = useQuery({
    queryKey: ['public-landing-careers'],
    queryFn: () => apiRequest<{ items: CareerRole[] }>('/careers?page_size=25'),
    retry: 0,
  })

  const mergedCareers = useMemo(() => {
    const liveBySlug = new Map<string, CareerRole>()
    for (const item of careersQuery.data?.items || []) {
      liveBySlug.set(item.slug, item)
    }

    return FALLBACK_CAREERS.map((card) => {
      const live = liveBySlug.get(card.slug) ?? liveBySlug.get(card.slug.replace('cybersecurity-engineer', 'cybersecurity-analyst'))
      return {
        ...card,
        description: live?.description || card.description,
        skills:
          live?.required_skill_names && live.required_skill_names.length > 0
            ? live.required_skill_names.slice(0, 4)
            : card.skills,
      }
    }).filter((c) => selectedCategory === 'All' || c.category === selectedCategory)
  }, [careersQuery.data, selectedCategory])

  return (
    <section id="career-paths" className="scroll-mt-20 border-t border-[#1C2947] bg-[#070D1D] py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Badge variant="violet">Career Path Explorer</Badge>
          <h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Explore High-Demand Engineering &amp; AI Career Pathways
          </h2>
          <p className="mt-3 text-pretty text-base text-slate-300">
            Inspect the required capabilities, core technologies, learning difficulty, and
            preparation milestones for every track — without inflated claims or guesswork.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter career pathways">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={
                selectedCategory === category
                  ? 'rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white'
                  : 'rounded-lg border border-[#24345A] bg-[#0C1427] px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:border-blue-400/50 hover:text-white'
              }
            >
              {category}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {mergedCareers.map((career) => (
            <SurfaceCard
              key={career.slug}
              className="flex flex-col justify-between border-[#1C2947] bg-[#0C1427] transition-all hover:border-blue-500/45"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium text-cyan-400">{career.category}</span>
                    <h3 className="mt-0.5 text-lg font-semibold text-white">{career.title}</h3>
                  </div>
                  <Badge variant="blue">{career.difficulty}</Badge>
                </div>

                <p className="text-sm leading-relaxed text-slate-300">{career.description}</p>

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-200">
                    <Layers className="h-3.5 w-3.5 text-violet-400" />
                    <span>Required Skills</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {career.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-[#24345A] bg-[#080E1E] px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-200">
                    <Cpu className="h-3.5 w-3.5 text-blue-400" />
                    <span>Relevant Technologies</span>
                  </div>
                  <p className="text-xs text-slate-400">{career.technologies.join(' • ')}</p>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-200">
                    <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Recommended Milestones</span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-400">
                    {career.milestones.map((m) => (
                      <li key={m} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" />
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-5 border-t border-[#1C2947] pt-3.5">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  <span>Assess readiness for {career.title}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </SurfaceCard>
          ))}
        </div>
      </div>
    </section>
  )
}
