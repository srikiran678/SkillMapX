"""Idempotent catalog seeder for SkillMap X (careers, skills, DAG edges, resources, templates)."""

import asyncio
import sys
import uuid
from pathlib import Path
from typing import Any, Dict, List, Tuple

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

BACKEND_DIR = Path(__file__).resolve().parents[2] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import get_session_factory, init_db_models  # noqa: E402
from app.models.catalog import CareerRequirement, CareerRole, Skill, SkillDependency  # noqa: E402
from app.models.learning import LearningResource, ProjectTemplate  # noqa: E402
from app.models.system import AdminSetting  # noqa: E402


SKILLS_SEED: List[Dict[str, Any]] = [
    # Programming
    {
        "slug": "python",
        "name": "Python Programming",
        "category": "Programming",
        "difficulty": "beginner",
        "description": "Core Python syntax, functions, OOP, async patterns, and standard library mastery.",
        "career_relevance": "Primary language for AI, ML, Data Science, and FastAPI backends.",
    },
    {
        "slug": "typescript",
        "name": "TypeScript",
        "category": "Programming",
        "difficulty": "intermediate",
        "description": "Static typing, generics, discriminated unions, and strict type-safe JS engineering.",
        "career_relevance": "Industry standard for scalable frontend and full-stack web apps.",
    },
    {
        "slug": "javascript",
        "name": "JavaScript (ES2023+)",
        "category": "Programming",
        "difficulty": "beginner",
        "description": "Closures, event loop, promises/async-await, DOM APIs, and modular JS.",
        "career_relevance": "Foundational language of web and cross-platform development.",
    },
    {
        "slug": "java-kotlin",
        "name": "Kotlin / Mobile OOP",
        "category": "Programming",
        "difficulty": "intermediate",
        "description": "Strongly typed OOP, coroutines, and reactive patterns for mobile engineering.",
        "career_relevance": "Core language for Android and cross-platform mobile apps.",
    },
    # Computer Science Fundamentals
    {
        "slug": "cs-os-networking",
        "name": "Operating Systems & Networking",
        "category": "Computer Science Fundamentals",
        "difficulty": "intermediate",
        "description": "Processes, threads, memory, TCP/IP, HTTP/HTTPS, DNS, and TLS fundamentals.",
        "career_relevance": "Essential for backend, cloud, DevOps, and cybersecurity engineers.",
    },
    {
        "slug": "git-linux",
        "name": "Git & Linux CLI",
        "category": "Computer Science Fundamentals",
        "difficulty": "beginner",
        "description": "Version control branching/rebasing, shell scripting, permissions, and process inspection.",
        "career_relevance": "Universal daily developer workflow across all engineering roles.",
    },
    # Data Structures and Algorithms
    {
        "slug": "dsa-core",
        "name": "Data Structures & Algorithms",
        "category": "Data Structures and Algorithms",
        "difficulty": "intermediate",
        "description": "Arrays, hash maps, trees, graphs, recursion, dynamic programming, and Big-O analysis.",
        "career_relevance": "Critical for software engineering problem-solving and technical interviews.",
    },
    {
        "slug": "graph-algorithms",
        "name": "Graph & Search Algorithms",
        "category": "Data Structures and Algorithms",
        "difficulty": "advanced",
        "description": "BFS/DFS, topological sort, shortest paths, cycle detection, and state-space search.",
        "career_relevance": "Directly powers dependency engines, compilers, and AI search.",
    },
    # Databases
    {
        "slug": "sql-postgresql",
        "name": "SQL & PostgreSQL",
        "category": "Databases",
        "difficulty": "beginner",
        "description": "Relational modeling, joins, aggregations, window functions, indexing, and ACID transactions.",
        "career_relevance": "Core persistence skill for backend, analytics, and data engineering.",
    },
    {
        "slug": "database-design-rls",
        "name": "Database Architecture & Security",
        "category": "Databases",
        "difficulty": "intermediate",
        "description": "Normalization, query optimization, migrations, and Row Level Security policies.",
        "career_relevance": "Required for multi-tenant SaaS backends and production data integrity.",
    },
    {
        "slug": "vector-databases",
        "name": "Vector Search & Embeddings Storage",
        "category": "Databases",
        "difficulty": "intermediate",
        "description": "Embeddings indexing (HNSW/IVFFlat), semantic similarity retrieval, and hybrid search.",
        "career_relevance": "Core building block for RAG and AI Engineer systems.",
    },
    # Web Development
    {
        "slug": "html-css-tailwind",
        "name": "HTML5, CSS & Responsive UI",
        "category": "Web Development",
        "difficulty": "beginner",
        "description": "Semantic HTML, Flexbox/Grid, Tailwind utility systems, and WCAG accessibility.",
        "career_relevance": "Foundation for Frontend and Full Stack engineers.",
    },
    {
        "slug": "react",
        "name": "React & Component Architecture",
        "category": "Web Development",
        "difficulty": "intermediate",
        "description": "Hooks, state management, TanStack Query, forms validation, and performance optimization.",
        "career_relevance": "Primary frontend framework for modern SaaS applications.",
    },
    {
        "slug": "fastapi-rest",
        "name": "REST APIs & FastAPI",
        "category": "Web Development",
        "difficulty": "intermediate",
        "description": "Typed API contracts, Pydantic validation, dependency injection, auth, and OpenAPI.",
        "career_relevance": "High-performance Python backend and AI service API layer.",
    },
    # Mobile Development
    {
        "slug": "react-native-flutter",
        "name": "Cross-Platform Mobile (React Native / Flutter)",
        "category": "Mobile Development",
        "difficulty": "intermediate",
        "description": "Mobile navigation, offline persistence, native device APIs, and responsive mobile UI.",
        "career_relevance": "Core skill for Mobile Application Developers.",
    },
    # Artificial Intelligence
    {
        "slug": "llm-engineering",
        "name": "LLM Engineering & Structured Outputs",
        "category": "Artificial Intelligence",
        "difficulty": "intermediate",
        "description": "Prompt architecture, JSON schema enforcement, tool calling, and evaluation rubrics.",
        "career_relevance": "Core competency for AI Engineers building reliable LLM products.",
    },
    {
        "slug": "rag-agents",
        "name": "RAG Pipelines & AI Agents",
        "category": "Artificial Intelligence",
        "difficulty": "advanced",
        "description": "Retrieval-augmented generation, multi-step agent orchestration, guardrails, and observability.",
        "career_relevance": "Defines modern production AI Engineer architectures.",
    },
    # Machine Learning
    {
        "slug": "math-stats-ml",
        "name": "Linear Algebra, Probability & Statistics",
        "category": "Machine Learning",
        "difficulty": "beginner",
        "description": "Distributions, hypothesis testing, regression math, gradients, and evaluation metrics.",
        "career_relevance": "Mathematical bedrock for Data Science, Data Analytics, and ML.",
    },
    {
        "slug": "supervised-ml",
        "name": "Supervised & Unsupervised ML",
        "category": "Machine Learning",
        "difficulty": "intermediate",
        "description": "Feature engineering, scikit-learn pipelines, cross-validation, trees, and clustering.",
        "career_relevance": "Essential for Machine Learning Engineers and Data Scientists.",
    },
    {
        "slug": "deep-learning",
        "name": "Deep Learning & Transformers",
        "category": "Machine Learning",
        "difficulty": "advanced",
        "description": "Neural networks, PyTorch training loops, attention mechanisms, and fine-tuning.",
        "career_relevance": "Required for advanced ML and AI engineering.",
    },
    {
        "slug": "data-visualization",
        "name": "Data Analysis & Visualization",
        "category": "Machine Learning",
        "difficulty": "beginner",
        "description": "Pandas exploratory analysis, KPI storytelling, cohort metrics, and clear charting.",
        "career_relevance": "Core daily skill for Data Analysts and Data Scientists.",
    },
    # Cloud Computing
    {
        "slug": "cloud-fundamentals",
        "name": "Cloud Architecture & IAM",
        "category": "Cloud Computing",
        "difficulty": "beginner",
        "description": "Compute, object storage, VPC networking, least-privilege IAM, and managed databases.",
        "career_relevance": "Required for Cloud, DevOps, and scalable backend roles.",
    },
    {
        "slug": "containers-docker",
        "name": "Docker & Container Orchestration",
        "category": "Cloud Computing",
        "difficulty": "intermediate",
        "description": "Multi-stage Dockerfiles, container networking, health checks, and Kubernetes basics.",
        "career_relevance": "Core execution environment for Cloud and DevOps Engineers.",
    },
    {
        "slug": "cicd-iac",
        "name": "CI/CD Pipelines & Infrastructure as Code",
        "category": "Cloud Computing",
        "difficulty": "advanced",
        "description": "GitHub Actions automation, Terraform declarative infra, blue/green & rollback strategies.",
        "career_relevance": "Core competency for DevOps and Cloud Engineers.",
    },
    # Cybersecurity
    {
        "slug": "appsec-owasp",
        "name": "Application Security & OWASP Top 10",
        "category": "Cybersecurity",
        "difficulty": "intermediate",
        "description": "AuthN/AuthZ, JWT security, SQLi/XSS/CSRF mitigation, input sanitization, and threat modeling.",
        "career_relevance": "Mandatory for Cybersecurity Analysts and production backend engineers.",
    },
    {
        "slug": "network-security-soc",
        "name": "Network Security & Threat Detection",
        "category": "Cybersecurity",
        "difficulty": "intermediate",
        "description": "Packet analysis, SIEM log correlation, incident triage, and vulnerability scanning.",
        "career_relevance": "Core operational skill for Cybersecurity Analysts.",
    },
    # Software Engineering
    {
        "slug": "testing-qa",
        "name": "Automated Testing & Verification",
        "category": "Software Engineering",
        "difficulty": "intermediate",
        "description": "Unit, integration, API contract, and Playwright E2E testing with deterministic fixtures.",
        "career_relevance": "Essential for reliable production software delivery.",
    },
    {
        "slug": "system-design",
        "name": "System Design & Reliability",
        "category": "Software Engineering",
        "difficulty": "advanced",
        "description": "Caching, queues, rate limiting, observability, failure modes, and modular monoliths.",
        "career_relevance": "Distinguishes production-ready Software and Backend Engineers.",
    },
    # Communication, Problem Solving, Professional Skills
    {
        "slug": "technical-communication",
        "name": "Technical Communication & Documentation",
        "category": "Communication",
        "difficulty": "beginner",
        "description": "Writing clear PRDs, ADRs, API specs, and structured explanations of trade-offs.",
        "career_relevance": "Multiplies effectiveness across engineering teams and interviews.",
    },
    {
        "slug": "structured-problem-solving",
        "name": "Structured Problem Solving & Debugging",
        "category": "Problem Solving",
        "difficulty": "beginner",
        "description": "Root-cause isolation, hypothesis testing, edge-case analysis, and decomposition.",
        "career_relevance": "Foundational competency for every technical career path.",
    },
    {
        "slug": "engineering-execution",
        "name": "Agile Execution & Code Review",
        "category": "Professional Skills",
        "difficulty": "beginner",
        "description": "Incremental milestones, PR reviews, time estimation, and ownership of deliverables.",
        "career_relevance": "Bridges academic learning to industry engineering standards.",
    },
    # High-Demand 2025/2026 Industry Skills (Imported from Live Job Market Trends)
    {
        "slug": "go-golang",
        "name": "Go (Golang) & Concurrency",
        "category": "Programming",
        "difficulty": "intermediate",
        "description": "Goroutines, channels, interfaces, high-throughput HTTP services, and cloud-native CLI/backend engineering.",
        "career_relevance": "In high demand for Cloud, DevOps, and scalable distributed Backend Engineering.",
    },
    {
        "slug": "nextjs-ssr",
        "name": "Next.js & Server-Side Rendering",
        "category": "Web Development",
        "difficulty": "intermediate",
        "description": "App Router, Server Components, streaming SSR, caching, and edge middleware for React production apps.",
        "career_relevance": "Dominant full-stack web delivery framework across startups and SaaS teams.",
    },
    {
        "slug": "graphql-event-apis",
        "name": "GraphQL & Event-Driven APIs (Kafka/Queues)",
        "category": "Web Development",
        "difficulty": "intermediate",
        "description": "Typed schemas, webhooks, asynchronous message brokers (Kafka/RabbitMQ), and decoupled workers.",
        "career_relevance": "Drives responsive full-stack, mobile, and microservice communication.",
    },
    {
        "slug": "redis-caching",
        "name": "Redis, Caching & Distributed State",
        "category": "Databases",
        "difficulty": "intermediate",
        "description": "In-memory caching, rate limiting, TTL eviction strategies, pub/sub, and semantic prompt caching.",
        "career_relevance": "Crucial for low-latency APIs, AI cost reduction, and scalable backends.",
    },
    {
        "slug": "kubernetes-orchestration",
        "name": "Kubernetes & Container Orchestration",
        "category": "Cloud Computing",
        "difficulty": "advanced",
        "description": "Deployments, Helm charts, HPA autoscaling, ingress networking, probes, and production cluster ops.",
        "career_relevance": "Core industry requirement for Cloud, DevOps, and production ML deployment.",
    },
    {
        "slug": "observability-otel",
        "name": "Observability, OpenTelemetry & Prometheus",
        "category": "Cloud Computing",
        "difficulty": "intermediate",
        "description": "Distributed tracing, structured metrics, Prometheus/Grafana dashboards, and SLO alerting.",
        "career_relevance": "Essential for operating reliable microservices and monitoring LLM latency/cost.",
    },
    {
        "slug": "mlops-llmops",
        "name": "MLOps, LLMOps & Evaluation Harnesses",
        "category": "Artificial Intelligence",
        "difficulty": "advanced",
        "description": "Automated model/prompt regression evals, latency/token budgeting, fine-tuning (LoRA), and inference serving.",
        "career_relevance": "Top hiring differentiator for AI Engineers, ML Engineers, and AI Agent Developers.",
    },
    {
        "slug": "mcp-tool-calling",
        "name": "Model Context Protocol (MCP) & Tool Calling",
        "category": "Artificial Intelligence",
        "difficulty": "intermediate",
        "description": "Structured function calling, stateful tool servers, memory loops, and multi-agent coordination.",
        "career_relevance": "Foundational protocol for modern Agentic AI products.",
    },
    {
        "slug": "ai-security-guardrails",
        "name": "AI Security & Prompt-Injection Defense",
        "category": "Cybersecurity",
        "difficulty": "advanced",
        "description": "Input sanitization, output schema enforcement, data exfiltration prevention, and red-teaming LLMs.",
        "career_relevance": "Critical security demand for AI Engineers and Cybersecurity Engineers.",
    },
    {
        "slug": "cloud-iam-zerotrust",
        "name": "Cloud Security, IAM & Zero-Trust Architecture",
        "category": "Cybersecurity",
        "difficulty": "intermediate",
        "description": "Least-privilege IAM roles, VPC segmentation, OIDC/OAuth2 federation, and secrets rotation.",
        "career_relevance": "Core requirement across Cloud Security, DevSecOps, and Backend infrastructure.",
    },
    {
        "slug": "spark-data-engineering",
        "name": "Big Data Pipelines (Spark & Cloud Warehouses)",
        "category": "Data & Analytics",
        "difficulty": "advanced",
        "description": "Distributed PySpark transformations, Snowflake/BigQuery warehouses, partitioning, and ETL orchestration.",
        "career_relevance": "High-demand infrastructure skill for Data Scientists and Analytics teams.",
    },
    {
        "slug": "bi-powerbi-tableau",
        "name": "BI Dashboards (Power BI / Tableau) & Storytelling",
        "category": "Data & Analytics",
        "difficulty": "beginner",
        "description": "Executive KPI modeling, DAX/calculated fields, cohort dashboards, and automated reporting.",
        "career_relevance": "Core day-to-day toolset demanded across Data Analyst roles.",
    },
    {
        "slug": "swift-kotlin-edge-ai",
        "name": "Native Mobile (SwiftUI/Jetpack Compose) & On-Device AI",
        "category": "Mobile Development",
        "difficulty": "advanced",
        "description": "Declarative native UI, CoreML/LiteRT inference, offline sync engines, and mobile profiling.",
        "career_relevance": "Distinguishes senior-ready Mobile Application Developers.",
    },
    {
        "slug": "ai-augmented-dev",
        "name": "AI-Assisted Engineering & Spec Verification",
        "category": "Software Engineering",
        "difficulty": "beginner",
        "description": "Structured spec prompting, automated test generation, diff auditing, and security review of AI code.",
        "career_relevance": "Expected daily workflow multiplier for modern Software and Full Stack Engineers.",
    },
]

# Directed edges: (skill_slug, prerequisite_slug, relationship_type)
DEPENDENCIES_SEED: List[Tuple[str, str, str]] = [
    ("typescript", "javascript", "prerequisite"),
    ("react", "javascript", "prerequisite"),
    ("react", "html-css-tailwind", "prerequisite"),
    ("react", "typescript", "prerequisite"),
    ("fastapi-rest", "python", "prerequisite"),
    ("fastapi-rest", "sql-postgresql", "prerequisite"),
    ("database-design-rls", "sql-postgresql", "prerequisite"),
    ("dsa-core", "python", "prerequisite"),
    ("graph-algorithms", "dsa-core", "prerequisite"),
    ("supervised-ml", "python", "prerequisite"),
    ("supervised-ml", "math-stats-ml", "prerequisite"),
    ("deep-learning", "supervised-ml", "prerequisite"),
    ("llm-engineering", "python", "prerequisite"),
    ("llm-engineering", "fastapi-rest", "prerequisite"),
    ("rag-agents", "llm-engineering", "prerequisite"),
    ("rag-agents", "vector-databases", "prerequisite"),
    ("vector-databases", "sql-postgresql", "prerequisite"),
    ("data-visualization", "python", "prerequisite"),
    ("data-visualization", "sql-postgresql", "prerequisite"),
    ("data-visualization", "math-stats-ml", "prerequisite"),
    ("containers-docker", "git-linux", "prerequisite"),
    ("containers-docker", "cs-os-networking", "prerequisite"),
    ("cicd-iac", "containers-docker", "prerequisite"),
    ("cicd-iac", "cloud-fundamentals", "prerequisite"),
    ("appsec-owasp", "cs-os-networking", "prerequisite"),
    ("network-security-soc", "cs-os-networking", "prerequisite"),
    ("system-design", "database-design-rls", "prerequisite"),
    ("system-design", "cs-os-networking", "prerequisite"),
    ("testing-qa", "git-linux", "prerequisite"),
    ("react-native-flutter", "typescript", "prerequisite"),
    ("nextjs-ssr", "react", "prerequisite"),
    ("graphql-event-apis", "fastapi-rest", "prerequisite"),
    ("redis-caching", "sql-postgresql", "prerequisite"),
    ("kubernetes-orchestration", "containers-docker", "prerequisite"),
    ("observability-otel", "containers-docker", "prerequisite"),
    ("mlops-llmops", "llm-engineering", "prerequisite"),
    ("mcp-tool-calling", "llm-engineering", "prerequisite"),
    ("ai-security-guardrails", "appsec-owasp", "prerequisite"),
    ("cloud-iam-zerotrust", "cloud-fundamentals", "prerequisite"),
    ("spark-data-engineering", "sql-postgresql", "prerequisite"),
    ("bi-powerbi-tableau", "data-visualization", "prerequisite"),
    ("swift-kotlin-edge-ai", "java-kotlin", "prerequisite"),
    ("ai-augmented-dev", "git-linux", "prerequisite"),
    # Related edges
    ("llm-engineering", "deep-learning", "related"),
    ("appsec-owasp", "fastapi-rest", "related"),
    ("technical-communication", "engineering-execution", "related"),
    ("mcp-tool-calling", "rag-agents", "related"),
    ("ai-security-guardrails", "llm-engineering", "related"),
]

# 12 Required Career Roles
CAREERS_SEED: List[Dict[str, Any]] = [
    {
        "slug": "ai-engineer",
        "title": "AI Engineer",
        "category": "Artificial Intelligence",
        "description": "Curated SkillMap X profile: designs production LLM applications, structured-output agents, RAG pipelines, and reliable AI APIs.",
        "reqs": [
            ("python", "required", 0.85, 1.5),
            ("llm-engineering", "required", 0.85, 2.0),
            ("rag-agents", "required", 0.80, 2.0),
            ("fastapi-rest", "required", 0.75, 1.4),
            ("vector-databases", "required", 0.75, 1.3),
            ("sql-postgresql", "foundational", 0.70, 1.0),
            ("git-linux", "foundational", 0.75, 0.9),
            ("testing-qa", "foundational", 0.70, 1.0),
            ("appsec-owasp", "foundational", 0.65, 1.0),
            ("system-design", "optional", 0.65, 0.8),
            ("mlops-llmops", "required", 0.75, 1.5),
            ("mcp-tool-calling", "required", 0.80, 1.6),
            ("ai-security-guardrails", "foundational", 0.70, 1.2),
        ],
    },
    {
        "slug": "ml-engineer",
        "title": "Machine Learning Engineer",
        "category": "Machine Learning",
        "description": "Curated SkillMap X profile: trains, evaluates, optimizes, and deploys supervised and deep learning models.",
        "reqs": [
            ("python", "required", 0.85, 1.5),
            ("math-stats-ml", "required", 0.80, 1.5),
            ("supervised-ml", "required", 0.85, 2.0),
            ("deep-learning", "required", 0.80, 1.8),
            ("sql-postgresql", "foundational", 0.70, 1.0),
            ("containers-docker", "foundational", 0.70, 1.0),
            ("dsa-core", "foundational", 0.70, 1.1),
            ("testing-qa", "optional", 0.65, 0.8),
            ("mlops-llmops", "required", 0.80, 1.6),
            ("kubernetes-orchestration", "optional", 0.65, 0.9),
        ],
    },
    {
        "slug": "full-stack-developer",
        "title": "Full Stack Developer",
        "category": "Web Development",
        "description": "Curated SkillMap X profile: builds end-to-end web products across React/TypeScript frontends, REST APIs, and relational databases.",
        "reqs": [
            ("javascript", "foundational", 0.80, 1.2),
            ("typescript", "required", 0.80, 1.6),
            ("html-css-tailwind", "foundational", 0.75, 1.1),
            ("react", "required", 0.85, 1.8),
            ("nextjs-ssr", "required", 0.75, 1.5),
            ("fastapi-rest", "required", 0.80, 1.6),
            ("sql-postgresql", "required", 0.80, 1.5),
            ("database-design-rls", "foundational", 0.70, 1.1),
            ("git-linux", "foundational", 0.75, 0.9),
            ("testing-qa", "foundational", 0.70, 1.0),
            ("appsec-owasp", "optional", 0.65, 0.8),
            ("ai-augmented-dev", "foundational", 0.75, 1.1),
        ],
    },
    {
        "slug": "backend-developer",
        "title": "Backend Developer",
        "category": "Web Development",
        "description": "Curated SkillMap X profile: architects APIs, relational databases, authentication, and scalable backend services.",
        "reqs": [
            ("python", "required", 0.85, 1.5),
            ("go-golang", "optional", 0.70, 1.0),
            ("fastapi-rest", "required", 0.85, 1.9),
            ("graphql-event-apis", "required", 0.75, 1.4),
            ("sql-postgresql", "required", 0.85, 1.7),
            ("redis-caching", "required", 0.75, 1.4),
            ("database-design-rls", "required", 0.80, 1.5),
            ("cs-os-networking", "foundational", 0.75, 1.1),
            ("appsec-owasp", "required", 0.75, 1.3),
            ("testing-qa", "foundational", 0.75, 1.1),
            ("system-design", "optional", 0.70, 1.0),
        ],
    },
    {
        "slug": "frontend-developer",
        "title": "Frontend Developer",
        "category": "Web Development",
        "description": "Curated SkillMap X profile: crafts accessible, high-performance, type-safe React interfaces and design systems.",
        "reqs": [
            ("html-css-tailwind", "required", 0.85, 1.6),
            ("javascript", "required", 0.85, 1.6),
            ("typescript", "required", 0.80, 1.7),
            ("react", "required", 0.85, 2.0),
            ("nextjs-ssr", "required", 0.80, 1.6),
            ("testing-qa", "foundational", 0.70, 1.1),
            ("git-linux", "foundational", 0.75, 0.9),
            ("technical-communication", "optional", 0.70, 0.7),
        ],
    },
    {
        "slug": "data-analyst",
        "title": "Data Analyst",
        "category": "Data & Analytics",
        "description": "Curated SkillMap X profile: transforms SQL datasets into actionable business metrics, statistical insights, and dashboards.",
        "reqs": [
            ("sql-postgresql", "required", 0.85, 1.9),
            ("data-visualization", "required", 0.85, 1.8),
            ("bi-powerbi-tableau", "required", 0.80, 1.7),
            ("math-stats-ml", "required", 0.75, 1.5),
            ("python", "foundational", 0.70, 1.2),
            ("technical-communication", "foundational", 0.75, 1.0),
            ("structured-problem-solving", "foundational", 0.75, 1.0),
        ],
    },
    {
        "slug": "data-scientist",
        "title": "Data Scientist",
        "category": "Data & Analytics",
        "description": "Curated SkillMap X profile: combines statistical modeling, experimentation, and machine learning to solve predictive problems.",
        "reqs": [
            ("python", "required", 0.85, 1.6),
            ("math-stats-ml", "required", 0.85, 1.8),
            ("supervised-ml", "required", 0.85, 1.9),
            ("data-visualization", "required", 0.80, 1.5),
            ("sql-postgresql", "foundational", 0.75, 1.2),
            ("spark-data-engineering", "required", 0.75, 1.4),
            ("deep-learning", "optional", 0.65, 0.9),
        ],
    },
    {
        "slug": "cybersecurity-analyst",
        "title": "Cybersecurity Analyst",
        "category": "Cybersecurity",
        "description": "Curated SkillMap X profile: secures applications and networks through threat modeling, vulnerability triage, and SOC analysis.",
        "reqs": [
            ("cs-os-networking", "required", 0.85, 1.7),
            ("appsec-owasp", "required", 0.85, 2.0),
            ("network-security-soc", "required", 0.85, 1.9),
            ("cloud-iam-zerotrust", "required", 0.80, 1.6),
            ("ai-security-guardrails", "foundational", 0.70, 1.2),
            ("git-linux", "foundational", 0.80, 1.3),
            ("python", "foundational", 0.65, 1.0),
            ("structured-problem-solving", "foundational", 0.75, 1.0),
        ],
    },
    {
        "slug": "cloud-engineer",
        "title": "Cloud Engineer",
        "category": "Cloud Computing",
        "description": "Curated SkillMap X profile: provisions resilient cloud infrastructure, IAM boundaries, containers, and managed data services.",
        "reqs": [
            ("cloud-fundamentals", "required", 0.85, 2.0),
            ("cs-os-networking", "required", 0.80, 1.6),
            ("containers-docker", "required", 0.80, 1.7),
            ("kubernetes-orchestration", "required", 0.80, 1.7),
            ("cloud-iam-zerotrust", "required", 0.80, 1.5),
            ("observability-otel", "foundational", 0.75, 1.3),
            ("git-linux", "foundational", 0.80, 1.3),
            ("cicd-iac", "foundational", 0.75, 1.4),
            ("appsec-owasp", "optional", 0.70, 0.9),
        ],
    },
    {
        "slug": "devops-engineer",
        "title": "DevOps Engineer",
        "category": "Cloud Computing",
        "description": "Curated SkillMap X profile: automates CI/CD delivery pipelines, container orchestration, observability, and zero-downtime releases.",
        "reqs": [
            ("git-linux", "required", 0.85, 1.6),
            ("containers-docker", "required", 0.85, 1.9),
            ("kubernetes-orchestration", "required", 0.85, 1.9),
            ("cicd-iac", "required", 0.85, 2.0),
            ("observability-otel", "required", 0.80, 1.6),
            ("cloud-fundamentals", "required", 0.80, 1.6),
            ("cs-os-networking", "foundational", 0.75, 1.2),
            ("testing-qa", "foundational", 0.75, 1.1),
        ],
    },
    {
        "slug": "mobile-app-developer",
        "title": "Mobile Application Developer",
        "category": "Mobile Development",
        "description": "Curated SkillMap X profile: delivers responsive cross-platform mobile apps with clean state and API synchronization.",
        "reqs": [
            ("typescript", "required", 0.80, 1.5),
            ("react-native-flutter", "required", 0.85, 2.0),
            ("swift-kotlin-edge-ai", "required", 0.75, 1.5),
            ("graphql-event-apis", "foundational", 0.70, 1.1),
            ("java-kotlin", "foundational", 0.70, 1.2),
            ("git-linux", "foundational", 0.75, 0.9),
            ("testing-qa", "foundational", 0.70, 1.0),
            ("appsec-owasp", "optional", 0.65, 0.8),
        ],
    },
    {
        "slug": "software-engineer",
        "title": "Software Engineer",
        "category": "Software Engineering",
        "description": "Curated SkillMap X profile: strong CS fundamentals, algorithms, clean architecture, testing, and end-to-end delivery.",
        "reqs": [
            ("python", "foundational", 0.80, 1.3),
            ("go-golang", "optional", 0.65, 0.9),
            ("dsa-core", "required", 0.85, 1.9),
            ("graph-algorithms", "foundational", 0.70, 1.2),
            ("sql-postgresql", "required", 0.75, 1.4),
            ("testing-qa", "required", 0.80, 1.5),
            ("system-design", "required", 0.75, 1.6),
            ("ai-augmented-dev", "foundational", 0.75, 1.2),
            ("git-linux", "foundational", 0.80, 1.1),
            ("engineering-execution", "foundational", 0.75, 1.0),
        ],
    },
    {
        "slug": "ai-agent-developer",
        "title": "AI Agent Developer",
        "category": "Artificial Intelligence",
        "description": "Curated SkillMap X profile: designs autonomous multi-step tool-calling workflows, memory graphs, and evaluation harnesses.",
        "reqs": [
            ("python", "required", 0.90, 2.0),
            ("llm-engineering", "required", 0.90, 2.2),
            ("rag-agents", "required", 0.90, 2.2),
            ("mcp-tool-calling", "required", 0.85, 2.0),
            ("mlops-llmops", "required", 0.80, 1.7),
            ("ai-security-guardrails", "required", 0.75, 1.4),
            ("fastapi-rest", "foundational", 0.80, 1.4),
            ("testing-qa", "required", 0.80, 1.4),
            ("system-design", "foundational", 0.75, 1.2),
            ("git-linux", "foundational", 0.75, 0.9),
        ],
    },
]


PROJECT_TEMPLATES_SEED: List[Dict[str, Any]] = [
    {
        "career_slug": "ai-engineer",
        "title": "Citation-Grounded Technical Q&A Assistant",
        "problem_statement": "Build a document-grounded Q&A API using structured JSON outputs, strict citation verification, and prompt-injection guards.",
        "difficulty": "beginner",
        "required_skills": ["python", "fastapi-rest", "llm-engineering"],
        "learning_objectives": [
            "Enforce Pydantic-validated JSON schemas from Gemini responses",
            "Separate untrusted document chunks from system instructions",
            "Implement deterministic citation checks before returning answers",
        ],
        "features": ["Document chunk uploader", "Structured Q&A endpoint", "Citation faithfulness badge"],
        "milestones": [
            {"id": "m1", "title": "Chunking & FastAPI endpoint", "done": False},
            {"id": "m2", "title": "Gemini structured output + schema validation", "done": False},
            {"id": "m3", "title": "Automated pytest verification suite", "done": False},
        ],
        "acceptance_criteria": ["100% responses validate against Pydantic schema", "Zero uncited claims"],
        "suggested_tech": ["Python", "FastAPI", "google-genai", "Pytest"],
        "deliverables": ["GitHub repository", "API documentation", "Test run output"],
    },
    {
        "career_slug": "ai-engineer",
        "title": "Multi-Agent Career Skill Auditor",
        "problem_statement": "Design a multi-agent workflow with vector retrieval, rubric evaluation, and execution telemetry.",
        "difficulty": "intermediate",
        "required_skills": ["python", "fastapi-rest", "vector-databases", "llm-engineering", "rag-agents"],
        "learning_objectives": [
            "Implement typed agent contracts and orchestrator run tracking",
            "Index skill competencies in pgvector for semantic matching",
            "Build fallback and retry policies for LLM calls",
        ],
        "features": ["Vector skill matcher", "Agent trace timeline", "Rubric grader"],
        "milestones": [
            {"id": "m1", "title": "PostgreSQL + vector schema", "done": False},
            {"id": "m2", "title": "Orchestrator & agent telemetry", "done": False},
            {"id": "m3", "title": "Integration tests & latency benchmark", "done": False},
        ],
        "acceptance_criteria": ["Retries handle transient errors", "All agent runs persisted cleanly"],
        "suggested_tech": ["FastAPI", "PostgreSQL", "pgvector", "google-genai"],
        "deliverables": ["Architecture diagram", "Working backend + tests"],
    },
    {
        "career_slug": "full-stack-developer",
        "title": "Multi-Tenant Issue & Sprint Tracker",
        "problem_statement": "Create a React + TypeScript + FastAPI workspace with Supabase RLS isolation and real-time analytics.",
        "difficulty": "intermediate",
        "required_skills": ["typescript", "react", "fastapi-rest", "sql-postgresql", "database-design-rls"],
        "learning_objectives": [
            "Enforce tenant isolation using PostgreSQL RLS policies",
            "Synchronize Zod frontend forms with FastAPI Pydantic schemas",
            "Write Playwright E2E tests covering auth and CRUD",
        ],
        "features": ["RBAC workspaces", "Kanban sprint board", "Velocity analytics"],
        "milestones": [
            {"id": "m1", "title": "Schema & RLS migration", "done": False},
            {"id": "m2", "title": "Typed API & React Query integration", "done": False},
            {"id": "m3", "title": "Playwright E2E suite", "done": False},
        ],
        "acceptance_criteria": ["Cross-tenant access denied", "Vitest + Pytest pass"],
        "suggested_tech": ["React", "TypeScript", "FastAPI", "PostgreSQL"],
        "deliverables": ["Deployed preview URL", "GitHub repo", "Test report"],
    },
    {
        "career_slug": "software-engineer",
        "title": "DAG Task Scheduler & Cycle Validator",
        "problem_statement": "Build a dependency graph engine supporting cycle detection, topological execution ordering, and critical path analysis.",
        "difficulty": "advanced",
        "required_skills": ["python", "dsa-core", "graph-algorithms", "testing-qa", "system-design"],
        "learning_objectives": [
            "Implement O(V+E) 3-color DFS cycle detection",
            "Compute parallel execution waves via Kahn's algorithm",
            "Prove correctness with adversarial graph property tests",
        ],
        "features": ["Cycle detector", "Topological wave planner", "JSON graph export"],
        "milestones": [
            {"id": "m1", "title": "Core graph engine", "done": False},
            {"id": "m2", "title": "REST API & persistence", "done": False},
            {"id": "m3", "title": "Property & stress tests", "done": False},
        ],
        "acceptance_criteria": ["Rejects all cyclic graphs", "Handles 10k-node DAG < 100ms"],
        "suggested_tech": ["Python", "FastAPI", "Pytest"],
        "deliverables": ["Source code", "Benchmark report"],
    },
]


async def seed_catalog(session: AsyncSession) -> Dict[str, int]:
    """Idempotently inserts career roles, skills, dependencies, requirements, resources, and templates."""
    skill_map: Dict[str, Skill] = {}
    created_skills = 0

    for item in SKILLS_SEED:
        existing = (
            await session.execute(select(Skill).where(Skill.slug == item["slug"]))
        ).scalar_one_or_none()
        if existing is None:
            existing = Skill(
                id=str(uuid.uuid4()),
                slug=item["slug"],
                name=item["name"],
                category=item["category"],
                description=item["description"],
                difficulty=item["difficulty"],
                proficiency_scale={
                    "0.0-0.29": "Novice / Unverified",
                    "0.30-0.59": "Developing",
                    "0.60-0.79": "Proficient",
                    "0.80-1.00": "Mastered",
                },
                assessment_criteria=[
                    "Conceptual accuracy",
                    "Practical implementation reasoning",
                    "Edge-case & failure handling",
                ],
                career_relevance=item["career_relevance"],
                is_seeded=True,
            )
            session.add(existing)
            created_skills += 1
        skill_map[item["slug"]] = existing
    await session.flush()

    created_deps = 0
    for skill_slug, prereq_slug, rel_type in DEPENDENCIES_SEED:
        s = skill_map[skill_slug]
        p = skill_map[prereq_slug]
        exists = (
            await session.execute(
                select(SkillDependency).where(
                    SkillDependency.skill_id == s.id,
                    SkillDependency.prerequisite_skill_id == p.id,
                    SkillDependency.relationship_type == rel_type,
                )
            )
        ).scalar_one_or_none()
        if exists is None:
            session.add(
                SkillDependency(
                    id=str(uuid.uuid4()),
                    skill_id=s.id,
                    prerequisite_skill_id=p.id,
                    relationship_type=rel_type,
                )
            )
            created_deps += 1

    career_map: Dict[str, CareerRole] = {}
    created_careers = 0
    for c_item in CAREERS_SEED:
        career = (
            await session.execute(select(CareerRole).where(CareerRole.slug == c_item["slug"]))
        ).scalar_one_or_none()
        if career is None:
            career = CareerRole(
                id=str(uuid.uuid4()),
                slug=c_item["slug"],
                title=c_item["title"],
                category=c_item["category"],
                description=c_item["description"],
                assessment_requirements=[
                    "Complete practical assessments for all required skills",
                    "Submit at least one verified portfolio project demonstrating integration",
                ],
                portfolio_suggestions=[
                    {"title": f"{c_item['title']} Capstone Project", "difficulty": "intermediate"}
                ],
                is_seeded=True,
                is_active=True,
            )
            session.add(career)
            created_careers += 1
        career_map[c_item["slug"]] = career
    await session.flush()

    created_reqs = 0
    for c_item in CAREERS_SEED:
        career = career_map[c_item["slug"]]
        for skill_slug, req_type, rec_prof, weight in c_item["reqs"]:
            skill = skill_map[skill_slug]
            req_exists = (
                await session.execute(
                    select(CareerRequirement).where(
                        CareerRequirement.career_id == career.id,
                        CareerRequirement.skill_id == skill.id,
                    )
                )
            ).scalar_one_or_none()
            if req_exists is None:
                session.add(
                    CareerRequirement(
                        id=str(uuid.uuid4()),
                        career_id=career.id,
                        skill_id=skill.id,
                        requirement_type=req_type,
                        recommended_proficiency=rec_prof,
                        importance_weight=weight,
                    )
                )
                created_reqs += 1

    created_resources = 0
    for skill_slug, skill in skill_map.items():
        res_exists = (
            await session.execute(
                select(LearningResource).where(LearningResource.skill_id == skill.id)
            )
        ).scalars().first()
        if res_exists is None:
            session.add(
                LearningResource(
                    id=str(uuid.uuid4()),
                    skill_id=skill.id,
                    title=f"{skill.name} — Official Practice Guide",
                    resource_type="docs",
                    url=f"https://skillmapx.dev/guides/{skill_slug}",
                    difficulty=skill.difficulty,
                    estimated_minutes=45,
                    is_seeded=True,
                )
            )
            created_resources += 1

    created_templates = 0
    for tpl in PROJECT_TEMPLATES_SEED:
        tpl_exists = (
            await session.execute(
                select(ProjectTemplate).where(ProjectTemplate.title == tpl["title"])
            )
        ).scalar_one_or_none()
        if tpl_exists is None:
            career = career_map.get(tpl["career_slug"])
            session.add(
                ProjectTemplate(
                    id=str(uuid.uuid4()),
                    career_id=career.id if career else None,
                    title=tpl["title"],
                    problem_statement=tpl["problem_statement"],
                    difficulty=tpl["difficulty"],
                    required_skill_ids=[skill_map[s].id for s in tpl["required_skills"] if s in skill_map],
                    learning_objectives=tpl["learning_objectives"],
                    features=tpl["features"],
                    milestones=tpl["milestones"],
                    acceptance_criteria=tpl["acceptance_criteria"],
                    suggested_tech=tpl["suggested_tech"],
                    deliverables=tpl["deliverables"],
                    is_seeded=True,
                )
            )
            created_templates += 1

    # Default admin settings
    for key, val, desc in [
        ("ai_generation_enabled", {"enabled": True}, "Enable Gemini AI generation workflows"),
        ("readiness_recency_half_life_days", {"days": 180}, "Recency decay half-life for assessments"),
    ]:
        s_exists = (
            await session.execute(select(AdminSetting).where(AdminSetting.key == key))
        ).scalar_one_or_none()
        if s_exists is None:
            session.add(
                AdminSetting(
                    id=str(uuid.uuid4()),
                    key=key,
                    value=val,
                    description=desc,
                )
            )

    await session.commit()
    return {
        "careers_created": created_careers,
        "skills_created": created_skills,
        "dependencies_created": created_deps,
        "requirements_created": created_reqs,
        "resources_created": created_resources,
        "templates_created": created_templates,
    }


async def main() -> None:
    await init_db_models()
    factory = get_session_factory()
    async with factory() as session:
        summary = await seed_catalog(session)
        print("Seed summary:", summary)


if __name__ == "__main__":
    asyncio.run(main())
