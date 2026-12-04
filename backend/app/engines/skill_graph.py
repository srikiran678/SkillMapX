"""Deterministic Skill Dependency Graph (DAG) engine with DFS cycle detection."""

from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class GraphEdge:
    skill_id: str
    prerequisite_skill_id: str
    relationship_type: str = "prerequisite"


class SkillGraphEngine:
    """Builds, validates, and analyzes directed acyclic skill dependency graphs."""

    @staticmethod
    def validate_acyclic(edges: list[GraphEdge]) -> tuple[bool, list[str]]:
        """3-color DFS cycle detection over prerequisite edges.

        Edge direction for dependency order: prerequisite_skill_id -> skill_id.
        """
        adj: dict[str, list[str]] = defaultdict(list)
        nodes: set[str] = set()
        for edge in edges:
            if edge.relationship_type != "prerequisite":
                continue
            if edge.skill_id == edge.prerequisite_skill_id:
                return False, [edge.skill_id, edge.skill_id]
            adj[edge.prerequisite_skill_id].append(edge.skill_id)
            nodes.add(edge.prerequisite_skill_id)
            nodes.add(edge.skill_id)

        state: dict[str, int] = {}  # 0=unvisited, 1=visiting, 2=visited
        parent: dict[str, str | None] = {}

        def dfs(node: str) -> list[str] | None:
            state[node] = 1
            for nxt in adj.get(node, []):
                nxt_state = state.get(nxt, 0)
                if nxt_state == 1:
                    cycle = [nxt, node]
                    cur = parent.get(node)
                    while cur is not None and cur != nxt:
                        cycle.append(cur)
                        cur = parent.get(cur)
                    cycle.append(nxt)
                    cycle.reverse()
                    return cycle
                if nxt_state == 0:
                    parent[nxt] = node
                    found = dfs(nxt)
                    if found:
                        return found
            state[node] = 2
            return None

        for node in sorted(nodes):
            if state.get(node, 0) == 0:
                cycle = dfs(node)
                if cycle:
                    return False, cycle
        return True, []

    @classmethod
    def would_create_cycle(
        cls,
        existing_edges: list[GraphEdge],
        skill_id: str,
        prerequisite_skill_id: str,
        relationship_type: str = "prerequisite",
    ) -> tuple[bool, list[str]]:
        if relationship_type != "prerequisite":
            return False, []
        candidate = existing_edges + [
            GraphEdge(
                skill_id=skill_id,
                prerequisite_skill_id=prerequisite_skill_id,
                relationship_type="prerequisite",
            )
        ]
        ok, cycle = cls.validate_acyclic(candidate)
        return (not ok), cycle

    @staticmethod
    def topological_depths(skill_ids: list[str], edges: list[GraphEdge]) -> dict[str, int]:
        """Computes topological depth (0 for roots) using Kahn's algorithm."""
        indegree: dict[str, int] = {sid: 0 for sid in skill_ids}
        adj: dict[str, list[str]] = defaultdict(list)
        for edge in edges:
            if edge.relationship_type != "prerequisite":
                continue
            if edge.prerequisite_skill_id in indegree and edge.skill_id in indegree:
                adj[edge.prerequisite_skill_id].append(edge.skill_id)
                indegree[edge.skill_id] += 1

        depth: dict[str, int] = {sid: 0 for sid in skill_ids}
        queue: deque[str] = deque(sorted(sid for sid, deg in indegree.items() if deg == 0))

        while queue:
            cur = queue.popleft()
            for nxt in adj.get(cur, []):
                depth[nxt] = max(depth[nxt], depth[cur] + 1)
                indegree[nxt] -= 1
                if indegree[nxt] == 0:
                    queue.append(nxt)
        return depth

    @classmethod
    def build_student_skill_map(
        cls,
        *,
        skills: list[Any],
        dependencies: list[Any],
        student_skills: list[Any],
        career_requirements: list[Any],
    ) -> dict[str, Any]:
        """Generates React Flow nodes, edges, and gap summary from DB entities."""
        edges = [
            GraphEdge(
                skill_id=d.skill_id,
                prerequisite_skill_id=d.prerequisite_skill_id,
                relationship_type=d.relationship_type,
            )
            for d in dependencies
        ]
        is_dag, cycle = cls.validate_acyclic(edges)

        student_map = {ss.skill_id: ss for ss in student_skills}
        req_map = {cr.skill_id: cr for cr in career_requirements}

        prereqs_by_skill: dict[str, list[str]] = defaultdict(list)
        for edge in edges:
            if edge.relationship_type == "prerequisite":
                prereqs_by_skill[edge.skill_id].append(edge.prerequisite_skill_id)

        skill_ids = [s.id for s in skills]
        depths = cls.topological_depths(skill_ids, edges)

        # Group nodes by topological layer for clean horizontal/vertical layout
        layers: dict[int, list[Any]] = defaultdict(list)
        for s in sorted(skills, key=lambda item: (depths.get(item.id, 0), item.category, item.name)):
            layers[depths.get(s.id, 0)].append(s)

        nodes_out: list[dict[str, Any]] = []
        recommended_next_ids: list[str] = []

        for layer_idx, layer_skills in sorted(layers.items()):
            for row_idx, skill in enumerate(layer_skills):
                ss = student_map.get(skill.id)
                verified = float(ss.verified_proficiency) if ss else 0.0
                self_rep = float(ss.self_reported_level) if ss else 0.0
                tier = ss.verification_tier if ss else "unassessed"

                if verified >= 0.80:
                    status_label = "mastered"
                elif verified >= 0.30:
                    status_label = "developing"
                else:
                    status_label = "missing"

                prereq_ids = prereqs_by_skill.get(skill.id, [])
                prereqs_satisfied = all(
                    (float(student_map[pid].verified_proficiency) >= 0.60 if pid in student_map else False)
                    for pid in prereq_ids
                )
                req = req_map.get(skill.id)
                is_career_required = req is not None
                is_recommended_next = (
                    status_label != "mastered"
                    and prereqs_satisfied
                    and (is_career_required or not req_map)
                )
                if is_recommended_next:
                    recommended_next_ids.append(skill.id)

                nodes_out.append(
                    {
                        "id": skill.id,
                        "slug": skill.slug,
                        "name": skill.name,
                        "category": skill.category,
                        "difficulty": skill.difficulty,
                        "status": status_label,
                        "verified_proficiency": round(verified, 3),
                        "self_reported_level": round(self_rep, 3),
                        "verification_tier": tier,
                        "is_career_required": is_career_required,
                        "requirement_type": req.requirement_type if req else None,
                        "recommended_proficiency": float(req.recommended_proficiency) if req else None,
                        "is_recommended_next": is_recommended_next,
                        "prerequisite_ids": prereq_ids,
                        "position": {
                            "x": layer_idx * 290,
                            "y": row_idx * 130,
                        },
                    }
                )

        edges_out = [
            {
                "id": f"{d.prerequisite_skill_id}->{d.skill_id}:{d.relationship_type}",
                "source": d.prerequisite_skill_id,
                "target": d.skill_id,
                "relationship_type": d.relationship_type,
            }
            for d in dependencies
        ]

        return {
            "is_valid_dag": is_dag,
            "cycle_detected": cycle,
            "nodes": nodes_out,
            "edges": edges_out,
            "recommended_next_skill_ids": recommended_next_ids,
        }
