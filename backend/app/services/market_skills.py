"""Live online job-market skill fetcher, canonical mapper, and student suggestion builder."""

import asyncio
import html
import re
import uuid
from dataclasses import dataclass
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError
from app.models.catalog import CareerRequirement, CareerRole, Skill
from app.models.student_state import StudentSkill

HTML_TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")


@dataclass(frozen=True)
class SkillTrendRule:
    slug: str
    name: str
    category: str
    difficulty: str
    description: str
    career_relevance: str
    patterns: tuple[str, ...]


SKILL_TREND_RULES: tuple[SkillTrendRule, ...] = (
    SkillTrendRule(
        slug="python",
        name="Python Programming",
        category="Programming",
        difficulty="beginner",
        description="Core Python syntax, OOP, async patterns, and ecosystem tooling.",
        career_relevance="Dominant language across AI, ML, Backend, Data, and Automation roles.",
        patterns=(r"\bpython\b",),
    ),
    SkillTrendRule(
        slug="typescript",
        name="TypeScript",
        category="Programming",
        difficulty="intermediate",
        description="Static typing, generics, and strict type-safe JavaScript engineering.",
        career_relevance="Industry standard for scalable web and full-stack teams.",
        patterns=(r"\btypescript\b", r"\bts\b"),
    ),
    SkillTrendRule(
        slug="go-golang",
        name="Go (Golang) & Concurrency",
        category="Programming",
        difficulty="intermediate",
        description="Goroutines, channels, interfaces, and high-throughput backend services.",
        career_relevance="Widely demanded for Cloud, DevOps, and high-scale Backend services.",
        patterns=(r"\bgolang\b", r"\bgo developer\b", r"\bgo/\b"),
    ),
    SkillTrendRule(
        slug="react",
        name="React",
        category="Frontend Development",
        difficulty="intermediate",
        description="Component architecture, hooks, state management, and performance tuning.",
        career_relevance="Leading frontend UI library across web engineering teams.",
        patterns=(r"\breact\b", r"\breact\.js\b", r"\breactjs\b"),
    ),
    SkillTrendRule(
        slug="nextjs-ssr",
        name="Next.js & Server-Side Rendering",
        category="Web Development",
        difficulty="intermediate",
        description="App Router, SSR, server actions, caching, and edge routing.",
        career_relevance="In high demand for production full-stack React roles.",
        patterns=(r"\bnext\.?js\b",),
    ),
    SkillTrendRule(
        slug="fastapi-rest",
        name="FastAPI & REST APIs",
        category="Web Development",
        difficulty="intermediate",
        description="Typed REST endpoints, Pydantic validation, auth, and OpenAPI docs.",
        career_relevance="Top Python web framework for AI and microservice backends.",
        patterns=(r"\bfastapi\b", r"\brest api\b", r"\brestful\b"),
    ),
    SkillTrendRule(
        slug="graphql-event-apis",
        name="GraphQL & Event-Driven APIs (Kafka/Queues)",
        category="Web Development",
        difficulty="intermediate",
        description="Typed schemas, webhooks, asynchronous message brokers (Kafka/RabbitMQ).",
        career_relevance="Core requirement for asynchronous backend and microservice roles.",
        patterns=(r"\bgraphql\b", r"\bkafka\b", r"\brabbitmq\b", r"\bevent-driven\b"),
    ),
    SkillTrendRule(
        slug="sql-postgresql",
        name="SQL & PostgreSQL",
        category="Databases",
        difficulty="beginner",
        description="Relational modeling, joins, window functions, indexing, and ACID.",
        career_relevance="Universal persistence and analytics requirement.",
        patterns=(r"\bpostgresql\b", r"\bpostgres\b", r"\bsql\b"),
    ),
    SkillTrendRule(
        slug="redis-caching",
        name="Redis, Caching & Distributed State",
        category="Databases",
        difficulty="intermediate",
        description="In-memory caching, rate limiting, queues, and semantic prompt caching.",
        career_relevance="Demanded for high-throughput backend and AI inference systems.",
        patterns=(r"\bredis\b", r"\bcaching\b"),
    ),
    SkillTrendRule(
        slug="vector-databases",
        name="Vector Databases & Embeddings",
        category="Databases",
        difficulty="intermediate",
        description="Embeddings, similarity search, pgvector, Pinecone, and Chroma/Milvus.",
        career_relevance="Powers retrieval-augmented AI systems and semantic search.",
        patterns=(r"\bpgvector\b", r"\bvector database", r"\bpinecone\b", r"\bmilvus\b", r"\bchroma\b", r"\bembeddings?\b"),
    ),
    SkillTrendRule(
        slug="llm-engineering",
        name="LLM Engineering & Structured Outputs",
        category="Artificial Intelligence",
        difficulty="intermediate",
        description="Prompt engineering, JSON schema enforcement, evals, and model routing.",
        career_relevance="Core skill for AI Engineer and AI Agent Developer hiring.",
        patterns=(r"\bllm\b", r"\bgenerative ai\b", r"\bgenai\b", r"\bgemini\b", r"\bopenai\b", r"\banthropic\b"),
    ),
    SkillTrendRule(
        slug="rag-agents",
        name="RAG & Agentic Workflows",
        category="Artificial Intelligence",
        difficulty="advanced",
        description="Hybrid retrieval, citation grounding, LangGraph/CrewAI workflows, and memory.",
        career_relevance="High-growth specialization across AI engineering roles.",
        patterns=(r"\brag\b", r"\bretrieval-augmented\b", r"\blangchain\b", r"\blamaindex\b", r"\bcrewai\b", r"\bai agent"),
    ),
    SkillTrendRule(
        slug="mcp-tool-calling",
        name="Model Context Protocol (MCP) & Tool Calling",
        category="Artificial Intelligence",
        difficulty="intermediate",
        description="Function calling, Model Context Protocol servers, and safe tool orchestration.",
        career_relevance="Emerging standard for AI Agent Developers and tool-use workflows.",
        patterns=(r"\bmcp\b", r"\bmodel context protocol\b", r"\bfunction calling\b", r"\btool calling\b"),
    ),
    SkillTrendRule(
        slug="mlops-llmops",
        name="MLOps, LLMOps & Evaluation Harnesses",
        category="Artificial Intelligence",
        difficulty="advanced",
        description="Model versioning, inference latency monitoring, automated evals, and LoRA tuning.",
        career_relevance="Bridges AI prototypes to reliable production deployments.",
        patterns=(r"\bmlops\b", r"\bllmops\b", r"\bmlflow\b", r"\bevals?\b", r"\bfine-tun"),
    ),
    SkillTrendRule(
        slug="supervised-ml",
        name="Supervised Machine Learning",
        category="Machine Learning",
        difficulty="intermediate",
        description="Regression, classification, feature engineering, and scikit-learn evaluation.",
        career_relevance="Core pillar for ML Engineers and Data Scientists.",
        patterns=(r"\bmachine learning\b", r"\bscikit-learn\b", r"\bxgboost\b", r"\bpytorch\b", r"\btensorflow\b"),
    ),
    SkillTrendRule(
        slug="spark-data-engineering",
        name="Big Data Pipelines (Spark & Cloud Warehouses)",
        category="Data & Analytics",
        difficulty="advanced",
        description="PySpark distributed transforms, Snowflake/BigQuery, and ETL workflows.",
        career_relevance="High-demand infrastructure skill for Data Science and Analytics.",
        patterns=(r"\bspark\b", r"\bpyspark\b", r"\bsnowflake\b", r"\bbigquery\b", r"\bdatabricks\b", r"\bdbt\b"),
    ),
    SkillTrendRule(
        slug="bi-powerbi-tableau",
        name="BI Dashboards (Power BI / Tableau) & Storytelling",
        category="Data & Analytics",
        difficulty="beginner",
        description="Executive KPI dashboards, DAX metrics, and interactive data storytelling.",
        career_relevance="Top day-to-day toolset demanded for Data Analysts.",
        patterns=(r"\bpower bi\b", r"\btableau\b", r"\blooker\b"),
    ),
    SkillTrendRule(
        slug="cloud-fundamentals",
        name="Cloud Infrastructure Foundations",
        category="Cloud Computing",
        difficulty="intermediate",
        description="AWS/GCP/Azure compute, serverless, managed storage, and networking.",
        career_relevance="Baseline expectation for Cloud, DevOps, and Backend teams.",
        patterns=(r"\baws\b", r"\bgcp\b", r"\bgoogle cloud\b", r"\bazure\b"),
    ),
    SkillTrendRule(
        slug="containers-docker",
        name="Containers & Docker",
        category="Cloud Computing",
        difficulty="intermediate",
        description="Multi-stage Dockerfiles, image security, and reproducible local environments.",
        career_relevance="Universal packaging prerequisite for production services.",
        patterns=(r"\bdocker\b", r"\bcontainers?\b"),
    ),
    SkillTrendRule(
        slug="kubernetes-orchestration",
        name="Kubernetes & Container Orchestration",
        category="Cloud Computing",
        difficulty="advanced",
        description="Deployments, Helm charts, autoscaling, ingress routing, and health probes.",
        career_relevance="Most frequently requested orchestration platform in Cloud & DevOps jobs.",
        patterns=(r"\bkubernetes\b", r"\bk8s\b", r"\bhelm\b"),
    ),
    SkillTrendRule(
        slug="cicd-iac",
        name="CI/CD Pipelines & Infrastructure as Code",
        category="Cloud Computing",
        difficulty="advanced",
        description="GitHub Actions, Terraform/OpenTofu declarative infra, and safe rollbacks.",
        career_relevance="Automates production delivery and infrastructure reliability.",
        patterns=(r"\bterraform\b", r"\bci/cd\b", r"\bgithub actions\b", r"\bansible\b"),
    ),
    SkillTrendRule(
        slug="observability-otel",
        name="Observability, OpenTelemetry & Prometheus",
        category="Cloud Computing",
        difficulty="intermediate",
        description="OpenTelemetry traces, Prometheus metrics, Grafana alerting, and SLOs.",
        career_relevance="Critical for debugging microservices and AI production latency.",
        patterns=(r"\bopentelemetry\b", r"\bprometheus\b", r"\bgrafana\b", r"\bobservability\b", r"\bdatadog\b"),
    ),
    SkillTrendRule(
        slug="appsec-owasp",
        name="Application Security & OWASP Top 10",
        category="Cybersecurity",
        difficulty="intermediate",
        description="Secure coding, auth hardening, injection prevention, and dependency scanning.",
        career_relevance="Core AppSec baseline across engineering and security teams.",
        patterns=(r"\bowasp\b", r"\bappsec\b", r"\bdevsecops\b", r"\bsast\b", r"\bdast\b"),
    ),
    SkillTrendRule(
        slug="cloud-iam-zerotrust",
        name="Cloud Security, IAM & Zero-Trust Architecture",
        category="Cybersecurity",
        difficulty="intermediate",
        description="Least-privilege IAM, OIDC/OAuth2 federation, and VPC segmentation.",
        career_relevance="High-demand security control across Cloud and Cybersecurity roles.",
        patterns=(r"\bzero.?trust\b", r"\biam\b", r"\boauth2?\b", r"\boidc\b", r"\bsiem\b", r"\bsoc\b"),
    ),
    SkillTrendRule(
        slug="ai-security-guardrails",
        name="AI Security & Prompt-Injection Defense",
        category="Cybersecurity",
        difficulty="advanced",
        description="LLM guardrails, prompt-injection sanitization, and output schema defense.",
        career_relevance="Rapidly growing security requirement for AI deployments.",
        patterns=(r"\bprompt injection\b", r"\bguardrails\b", r"\bai security\b"),
    ),
    SkillTrendRule(
        slug="react-native-flutter",
        name="Cross-Platform Mobile (React Native / Flutter)",
        category="Mobile Development",
        difficulty="intermediate",
        description="Cross-platform iOS/Android mobile UIs, state sync, and native bridges.",
        career_relevance="Top cross-platform demand in mobile job postings.",
        patterns=(r"\breact native\b", r"\bflutter\b", r"\bdart\b"),
    ),
    SkillTrendRule(
        slug="swift-kotlin-edge-ai",
        name="Native Mobile (SwiftUI/Jetpack Compose) & On-Device AI",
        category="Mobile Development",
        difficulty="advanced",
        description="Declarative iOS/Android UIs and CoreML/LiteRT edge inference.",
        career_relevance="Demanded for native mobile and on-device AI apps.",
        patterns=(r"\bswiftui\b", r"\bswift\b", r"\bkotlin\b", r"\bjetpack compose\b", r"\bcoreml\b"),
    ),
    SkillTrendRule(
        slug="testing-qa",
        name="Automated Testing & QA Engineering",
        category="Software Engineering",
        difficulty="intermediate",
        description="Pytest, Vitest, Playwright E2E, contract testing, and CI verification.",
        career_relevance="Separates production software from fragile demos.",
        patterns=(r"\bplaywright\b", r"\bpytest\b", r"\bunit test", r"\bvitest\b", r"\bjest\b"),
    ),
    SkillTrendRule(
        slug="system-design",
        name="System Design & Reliability",
        category="Software Engineering",
        difficulty="advanced",
        description="Distributed architecture, rate limiting, queues, and fault tolerance.",
        career_relevance="Essential for Software, Backend, and Staff-track engineering.",
        patterns=(r"\bsystem design\b", r"\bmicroservices\b", r"\bdistributed systems\b"),
    ),
    SkillTrendRule(
        slug="git-linux",
        name="Git & Linux CLI",
        category="Computer Science Fundamentals",
        difficulty="beginner",
        description="Branching workflows, shell scripting, permissions, and process debugging.",
        career_relevance="Daily prerequisite for virtually every technical role.",
        patterns=(r"\blinux\b", r"\bgit\b", r"\bbash\b"),
    ),
    SkillTrendRule(
        slug="rust-systems",
        name="Rust Systems Programming",
        category="Programming",
        difficulty="advanced",
        description="Memory-safe concurrency, WebAssembly, CLI tooling, and high-speed runtimes.",
        career_relevance="Growing adoption across infrastructure, AI runtimes, and security tooling.",
        patterns=(r"\brust\b",),
    ),
)

DEFAULT_ROLE_FALLBACK_SLUGS: dict[str, tuple[str, ...]] = {
    "ai-engineer": ("python", "llm-engineering", "rag-agents", "mcp-tool-calling", "mlops-llmops", "vector-databases"),
    "ai-agent-developer": ("python", "llm-engineering", "rag-agents", "mcp-tool-calling", "mlops-llmops", "ai-security-guardrails"),
    "ml-engineer": ("python", "supervised-ml", "mlops-llmops", "kubernetes-orchestration", "containers-docker"),
    "software-engineer": ("python", "typescript", "system-design", "testing-qa", "sql-postgresql", "go-golang"),
    "backend-developer": ("python", "fastapi-rest", "sql-postgresql", "redis-caching", "graphql-event-apis", "go-golang"),
    "frontend-developer": ("typescript", "react", "nextjs-ssr", "testing-qa"),
    "full-stack-developer": ("typescript", "react", "nextjs-ssr", "fastapi-rest", "sql-postgresql"),
    "data-scientist": ("python", "supervised-ml", "spark-data-engineering", "sql-postgresql"),
    "data-analyst": ("sql-postgresql", "bi-powerbi-tableau", "python"),
    "cloud-engineer": ("cloud-fundamentals", "containers-docker", "kubernetes-orchestration", "cloud-iam-zerotrust", "observability-otel"),
    "devops-engineer": ("containers-docker", "kubernetes-orchestration", "cicd-iac", "observability-otel", "cloud-fundamentals"),
    "cybersecurity-analyst": ("appsec-owasp", "cloud-iam-zerotrust", "ai-security-guardrails", "git-linux"),
    "mobile-app-developer": ("react-native-flutter", "swift-kotlin-edge-ai", "typescript", "graphql-event-apis"),
}


def sanitize_web_text(raw: str, max_len: int = 1600) -> str:
    """Strip HTML tags and collapse whitespace from untrusted external job payloads."""
    unescaped = html.unescape(raw or "")
    stripped = HTML_TAG_RE.sub(" ", unescaped)
    normalized = WHITESPACE_RE.sub(" ", stripped).strip()
    return normalized[:max_len]


def _role_keywords(career_title: str) -> list[str]:
    low = career_title.lower()
    tokens = [t for t in re.split(r"[^a-z0-9]+", low) if len(t) >= 2 and t not in {"and", "the", "application"}]
    if "ai" in tokens:
        tokens.extend(["llm", "machine learning"])
    if "full" in tokens and "stack" in tokens:
        tokens.extend(["react", "node", "typescript"])
    if "cybersecurity" in tokens:
        tokens.extend(["security", "appsec", "soc"])
    if "devops" in tokens or "cloud" in tokens:
        tokens.extend(["kubernetes", "aws", "terraform", "docker"])
    if "mobile" in tokens:
        tokens.extend(["ios", "android", "flutter", "react native"])
    return list(dict.fromkeys(tokens))


async def _fetch_remotive(client: httpx.AsyncClient, query: str) -> dict[str, Any]:
    url = "https://remotive.com/api/remote-jobs"
    resp = await client.get(url, params={"search": query, "limit": 25})
    resp.raise_for_status()
    payload = resp.json()
    postings = []
    for job in payload.get("jobs", [])[:25]:
        tags = " ".join(str(t) for t in (job.get("tags") or []))
        postings.append(
            {
                "source": "Remotive Live Jobs",
                "title": sanitize_web_text(str(job.get("title", "")), 140),
                "company": sanitize_web_text(str(job.get("company_name", "")), 80),
                "url": str(job.get("url", "")),
                "text": sanitize_web_text(f"{job.get('title', '')} {tags} {job.get('description', '')}", 1800),
            }
        )
    return {"source": "Remotive Live Jobs", "status": "ok", "postings": postings}


async def _fetch_arbeitnow(client: httpx.AsyncClient, role_tokens: list[str]) -> dict[str, Any]:
    url = "https://www.arbeitnow.com/api/job-board-api"
    resp = await client.get(url, params={"page": 1})
    resp.raise_for_status()
    payload = resp.json()
    matched = []
    fallback = []
    for job in payload.get("data", [])[:120]:
        tags = " ".join(str(t) for t in (job.get("tags") or []))
        title = sanitize_web_text(str(job.get("title", "")), 140)
        combined = sanitize_web_text(f"{title} {tags} {job.get('description', '')}", 1800)
        entry = {
            "source": "Arbeitnow Job Board",
            "title": title,
            "company": sanitize_web_text(str(job.get("company_name", "")), 80),
            "url": str(job.get("url", "")),
            "text": combined,
        }
        low = combined.lower()
        if any(tok in low for tok in role_tokens):
            matched.append(entry)
        elif len(fallback) < 12:
            fallback.append(entry)
    selected = matched[:25] if matched else fallback
    return {"source": "Arbeitnow Job Board", "status": "ok", "postings": selected}


async def _fetch_hn_algolia(client: httpx.AsyncClient, query: str) -> dict[str, Any]:
    url = "https://hn.algolia.com/api/v1/search"
    resp = await client.get(
        url,
        params={"query": f"hiring {query}", "tags": "comment", "hitsPerPage": 20},
    )
    resp.raise_for_status()
    payload = resp.json()
    postings = []
    for hit in payload.get("hits", [])[:20]:
        text = sanitize_web_text(str(hit.get("comment_text", "")), 1600)
        if not text:
            continue
        postings.append(
            {
                "source": "Hacker News Hiring",
                "title": text[:80] + ("..." if len(text) > 80 else ""),
                "company": sanitize_web_text(str(hit.get("author", "HN")), 60),
                "url": f"https://news.ycombinator.com/item?id={hit.get('objectID', '')}",
                "text": text,
            }
        )
    return {"source": "Hacker News Hiring", "status": "ok", "postings": postings}


async def fetch_live_market_data(career_title: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Fetch live job-market postings concurrently from public internet endpoints."""
    tokens = _role_keywords(career_title)
    search_query = " ".join(tokens[:2]) if tokens else career_title

    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
        results = await asyncio.gather(
            _fetch_remotive(client, search_query),
            _fetch_arbeitnow(client, tokens),
            _fetch_hn_algolia(client, search_query),
            return_exceptions=True,
        )

    source_names = ("Remotive Live Jobs", "Arbeitnow Job Board", "Hacker News Hiring")
    sources_checked: list[dict[str, Any]] = []
    all_postings: list[dict[str, Any]] = []
    succeeded = 0

    for name, res in zip(source_names, results, strict=True):
        if isinstance(res, Exception):
            sources_checked.append({"source": name, "status": f"error: {type(res).__name__}", "postings_scanned": 0})
            continue
        succeeded += 1
        postings = res.get("postings", [])
        all_postings.extend(postings)
        sources_checked.append({"source": name, "status": "ok", "postings_scanned": len(postings)})

    if succeeded == 0:
        raise AppError(
            "market_sources_unreachable",
            "Could not reach live online job-market sources (Remotive, Arbeitnow, HN). Verify internet connectivity and retry.",
            503,
        )

    return sources_checked, all_postings


def extract_demanding_skills(
    *,
    career_slug: str,
    postings: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Score canonical and emerging industry skills from live job postings."""
    compiled: list[tuple[SkillTrendRule, list[re.Pattern[str]]]] = [
        (rule, [re.compile(pat, re.IGNORECASE) for pat in rule.patterns])
        for rule in SKILL_TREND_RULES
    ]
    counts: dict[str, int] = {}
    samples: dict[str, list[dict[str, str]]] = {}

    for post in postings:
        text = post.get("text", "")
        if not text:
            continue
        for rule, pats in compiled:
            if any(p.search(text) for p in pats):
                counts[rule.slug] = counts.get(rule.slug, 0) + 1
                if len(samples.setdefault(rule.slug, [])) < 2:
                    samples[rule.slug].append(
                        {
                            "title": post.get("title", ""),
                            "company": post.get("company", ""),
                            "source": post.get("source", ""),
                            "url": post.get("url", ""),
                        }
                    )

    # Ensure role-relevant core market skills remain ranked even if a specific niche job board is sparse
    for slug in DEFAULT_ROLE_FALLBACK_SLUGS.get(career_slug, ()):
        counts.setdefault(slug, 1)

    rule_by_slug = {r.slug: r for r in SKILL_TREND_RULES}
    max_mentions = max(counts.values()) if counts else 1
    ranked: list[dict[str, Any]] = []
    for slug, mentions in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])):
        rule = rule_by_slug[slug]
        demand_score = min(100, max(35, round((mentions / max_mentions) * 100)))
        ranked.append(
            {
                "rule": rule,
                "mentions": mentions,
                "demand_score": demand_score,
                "samples": samples.get(slug, []),
            }
        )
    return ranked[:12]


async def sync_market_skills_for_career(
    db: AsyncSession,
    *,
    career: CareerRole,
    student_id: str,
    fetcher=fetch_live_market_data,
) -> dict[str, Any]:
    """Fetch live online skills for a job role, upsert Skills + CareerRequirements, and suggest gaps to the user."""
    sources_checked, postings = await fetcher(career.title)
    ranked = extract_demanding_skills(career_slug=career.slug, postings=postings)

    existing_skills = {
        s.slug: s for s in (await db.execute(select(Skill))).scalars().all()
    }
    existing_reqs = {
        r.skill_id: r
        for r in (
            await db.execute(
                select(CareerRequirement).where(CareerRequirement.career_id == career.id)
            )
        )
        .scalars()
        .all()
    }

    created_skills = 0
    added_to_role = 0
    updated_role_weights = 0
    skill_ids_in_order: list[tuple[Skill, dict[str, Any]]] = []

    for item in ranked:
        rule: SkillTrendRule = item["rule"]
        skill = existing_skills.get(rule.slug)
        if skill is None:
            skill = Skill(
                id=str(uuid.uuid4()),
                slug=rule.slug,
                name=rule.name,
                category=rule.category,
                description=rule.description,
                difficulty=rule.difficulty,
                proficiency_scale={
                    "0.3": "Foundational syntax & concepts",
                    "0.6": "Builds reliable practical components",
                    "0.85": "Designs, debugs, and tests production systems",
                },
                assessment_criteria=[
                    "Accurate technical conceptual grasp",
                    "Practical application and trade-off reasoning",
                    "Edge-case & security awareness",
                ],
                career_relevance=rule.career_relevance,
                is_seeded=False,
            )
            db.add(skill)
            await db.flush()
            existing_skills[skill.slug] = skill
            created_skills += 1

        # Calibrate weight from live demand score (0.9 to 2.1 scale)
        calibrated_weight = round(0.9 + (item["demand_score"] / 100.0) * 1.1, 2)
        req = existing_reqs.get(skill.id)
        was_new_to_role = req is None
        if req is None:
            req = CareerRequirement(
                id=str(uuid.uuid4()),
                career_id=career.id,
                skill_id=skill.id,
                requirement_type="required" if item["demand_score"] >= 70 else "foundational",
                recommended_proficiency=0.80 if item["demand_score"] >= 70 else 0.70,
                importance_weight=calibrated_weight,
            )
            db.add(req)
            existing_reqs[skill.id] = req
            added_to_role += 1
        elif calibrated_weight > float(req.importance_weight):
            req.importance_weight = calibrated_weight
            updated_role_weights += 1

        skill_ids_in_order.append((skill, {**item, "was_new_to_role": was_new_to_role}))

    await db.flush()

    student_skills = {
        ss.skill_id: ss
        for ss in (
            await db.execute(select(StudentSkill).where(StudentSkill.student_id == student_id))
        )
        .scalars()
        .all()
    }

    suggestions = []
    for skill, meta in skill_ids_in_order:
        ss = student_skills.get(skill.id)
        verified_pct = round(float(ss.verified_proficiency) * 100) if ss else 0
        self_pct = round(float(ss.self_reported_level) * 100) if ss else 0
        if verified_pct >= 80:
            status = "mastered"
            action = "Maintained"
        elif verified_pct >= 30:
            status = "developing"
            action = "Level Up Proficiency"
        else:
            status = "missing"
            action = "Verify via Assessment"

        suggestions.append(
            {
                "skill_id": skill.id,
                "slug": skill.slug,
                "skill_name": skill.name,
                "category": skill.category,
                "difficulty": skill.difficulty,
                "career_relevance": skill.career_relevance,
                "demand_mentions": meta["mentions"],
                "demand_score": meta["demand_score"],
                "imported_new": meta["was_new_to_role"],
                "student_status": status,
                "verified_pct": verified_pct,
                "self_reported_pct": self_pct,
                "recommended_action": action,
                "sample_postings": meta["samples"],
            }
        )

    # Sort suggestions so unmastered demanding skills appear first for the user
    status_priority = {"missing": 0, "developing": 1, "mastered": 2}
    suggestions.sort(key=lambda s: (status_priority[s["student_status"]], -s["demand_score"]))

    return {
        "career_id": career.id,
        "career_title": career.title,
        "sources_checked": sources_checked,
        "postings_scanned": len(postings),
        "created_skills_count": created_skills,
        "added_to_role_count": added_to_role,
        "updated_role_weights_count": updated_role_weights,
        "suggestions": suggestions,
    }


async def get_cached_career_suggestions(
    db: AsyncSession,
    *,
    career: CareerRole,
    student_id: str,
) -> list[dict[str, Any]]:
    """Return personalized demanding skill suggestions for a career directly from stored catalog weights."""
    reqs = list(
        (
            await db.execute(
                select(CareerRequirement).where(CareerRequirement.career_id == career.id)
            )
        )
        .scalars()
        .all()
    )
    skills = {s.id: s for s in (await db.execute(select(Skill))).scalars().all()}
    student_skills = {
        ss.skill_id: ss
        for ss in (
            await db.execute(select(StudentSkill).where(StudentSkill.student_id == student_id))
        )
        .scalars()
        .all()
    }

    suggestions = []
    for req in reqs:
        skill = skills.get(req.skill_id)
        if skill is None:
            continue
        ss = student_skills.get(skill.id)
        verified_pct = round(float(ss.verified_proficiency) * 100) if ss else 0
        self_pct = round(float(ss.self_reported_level) * 100) if ss else 0
        if verified_pct >= 80:
            status = "mastered"
            action = "Maintained"
        elif verified_pct >= 30:
            status = "developing"
            action = "Level Up Proficiency"
        else:
            status = "missing"
            action = "Verify via Assessment"
        demand_score = min(100, max(45, round((float(req.importance_weight) / 2.2) * 100)))
        suggestions.append(
            {
                "skill_id": skill.id,
                "slug": skill.slug,
                "skill_name": skill.name,
                "category": skill.category,
                "difficulty": skill.difficulty,
                "career_relevance": skill.career_relevance,
                "demand_mentions": 0,
                "demand_score": demand_score,
                "imported_new": False,
                "student_status": status,
                "verified_pct": verified_pct,
                "self_reported_pct": self_pct,
                "recommended_action": action,
                "sample_postings": [],
            }
        )

    status_priority = {"missing": 0, "developing": 1, "mastered": 2}
    suggestions.sort(key=lambda s: (status_priority[s["student_status"]], -s["demand_score"]))
    return suggestions[:12]
