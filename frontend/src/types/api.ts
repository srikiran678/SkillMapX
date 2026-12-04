export interface Profile {
  id: string
  email: string
  full_name: string
  role: 'student' | 'admin'
  education_level: string | null
  degree: string | null
  branch: string | null
  academic_year: string | null
  experience_summary: string | null
  bio: string | null
  github_url: string | null
  portfolio_url: string | null
  onboarding_completed: boolean
  target_career_id: string | null
}

export interface UserPreferences {
  id: string
  user_id: string
  weekly_study_hours: number
  experience_level: string | null
  preferred_learning_methods: string[]
  interests: string[]
  career_goals: string | null
  current_projects: Array<Record<string, unknown>>
  existing_certifications: string[]
  notification_settings: Record<string, unknown>
}

export interface CareerRole {
  id: string
  slug: string
  title: string
  category: string
  description: string
  assessment_requirements: string[]
  portfolio_suggestions: Array<{ title: string; difficulty: string }>
  is_seeded: boolean
  skill_count?: number
  benchmark_disclaimer?: string
}

export interface Skill {
  id: string
  slug: string
  name: string
  category: string
  description: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  proficiency_scale: Record<string, string>
  assessment_criteria: string[]
  career_relevance: string | null
  is_seeded?: boolean
}

export interface ReadinessSkillBreakdown {
  skill_id: string
  skill_slug: string
  skill_name: string
  category: string
  requirement_type: 'required' | 'foundational' | 'optional'
  importance_weight: number
  recommended_proficiency: number
  verified_proficiency: number
  raw_verified_proficiency: number
  self_reported_level: number
  verification_tier: string
  evidence_count: number
  recency_factor: number
  prereq_multiplier: number
  missing_prerequisites: string[]
  gap: number
  contribution_pct: number
}

export interface ReadinessReport {
  career_id: string
  career_title: string
  formula: string
  overall_readiness: number
  technical_competency: number
  foundational_competency: number
  evidence_confidence: number
  total_weight: number
  skills_assessed_count: number
  skills_total_count: number
  skill_gaps: ReadinessSkillBreakdown[]
  strongest_skills: ReadinessSkillBreakdown[]
  weakest_skills: ReadinessSkillBreakdown[]
  recommended_next_actions: string[]
  breakdown: ReadinessSkillBreakdown[]
}

export interface SkillMapNode {
  id: string
  slug: string
  name: string
  category: string
  difficulty: string
  status: 'mastered' | 'developing' | 'missing'
  verified_proficiency: number
  self_reported_level: number
  verification_tier: string
  is_career_required: boolean
  requirement_type: string | null
  recommended_proficiency: number | null
  is_recommended_next: boolean
  prerequisite_ids: string[]
  position: { x: number; y: number }
}

export interface SkillMapEdge {
  id: string
  source: string
  target: string
  relationship_type: 'prerequisite' | 'related'
}

export interface SkillMapGraph {
  career_id: string | null
  is_valid_dag: boolean
  cycle_detected: string[]
  nodes: SkillMapNode[]
  edges: SkillMapEdge[]
  recommended_next_skill_ids: string[]
}

export interface AssessmentQuestion {
  id: string
  order_index: number
  question_type: string
  prompt: string
  options: string[] | null
  rubric: string[]
  max_score: number
}

export interface Assessment {
  id: string
  skill_id: string
  skill_name: string
  title: string
  difficulty: string
  status: string
  questions?: AssessmentQuestion[]
  latest_attempt?: {
    id: string
    status: string
    percentage: number
  } | null
}

export interface LearningTask {
  id: string
  plan_id?: string
  skill_id: string | null
  skill_name?: string
  title: string
  description: string
  task_type: string
  scheduled_date: string | null
  estimated_minutes: number
  priority_order: number
  status: string
  resources: Array<{ title: string; url: string; resource_type: string }>
  evaluation_feedback?: string | null
}

export interface LearningPlan {
  id: string
  career_id: string | null
  title: string
  cadence: 'daily' | 'weekly' | 'monthly'
  status: string
  priorities: Array<{ label: string }>
  schedule_config: Record<string, unknown>
}

export interface StudentProject {
  id: string
  template_id: string | null
  career_id: string | null
  title: string
  difficulty: string
  status: string
  prerequisite_warnings: string[]
  milestone_progress: Array<{ id: string; title: string; done: boolean }>
  spec: Record<string, unknown>
}
