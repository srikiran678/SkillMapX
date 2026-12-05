"""onboarding_and_recommendations

Revision ID: 2a9e4d1b8c3f
Revises: 1c7b58daf7b9
Create Date: 2026-12-04 22:25:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import app.db.types


revision: str = "2a9e4d1b8c3f"
down_revision: Union[str, None] = "1c7b58daf7b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("college_name", sa.String(length=200), nullable=True))
    op.add_column("profiles", sa.Column("location", sa.String(length=160), nullable=True))
    op.add_column("profiles", sa.Column("graduation_year", sa.Integer(), nullable=True))

    op.add_column(
        "user_preferences",
        sa.Column("development_experience", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "user_preferences",
        sa.Column("programming_languages", app.db.types.JSONType(), nullable=False, server_default="[]"),
    )
    op.add_column(
        "user_preferences",
        sa.Column("preferred_programming_language", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "user_preferences",
        sa.Column("target_companies", app.db.types.JSONType(), nullable=False, server_default="[]"),
    )
    op.add_column(
        "user_preferences",
        sa.Column("target_salary", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "user_preferences",
        sa.Column("preferred_industries", app.db.types.JSONType(), nullable=False, server_default="[]"),
    )
    op.add_column(
        "user_preferences",
        sa.Column("post_grad_preference", sa.String(length=64), nullable=True),
    )

    op.create_table(
        "career_recommendations",
        sa.Column("student_id", app.db.types.GUID(length=36), nullable=False),
        sa.Column("career_id", app.db.types.GUID(length=36), nullable=True),
        sa.Column("career_name", sa.String(length=160), nullable=False),
        sa.Column("compatibility_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("recommended_skills", app.db.types.JSONType(), nullable=False),
        sa.Column("roadmap_summary", sa.Text(), nullable=False),
        sa.Column("is_ai_generated", sa.Boolean(), nullable=False),
        sa.Column("agent_run_id", app.db.types.GUID(length=36), nullable=True),
        sa.Column("id", app.db.types.GUID(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "compatibility_score >= 0 AND compatibility_score <= 100",
            name="ck_career_rec_score",
        ),
        sa.ForeignKeyConstraint(["agent_run_id"], ["agent_runs.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["career_id"], ["career_roles.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["student_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_career_recommendations_career_id"),
        "career_recommendations",
        ["career_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_career_recommendations_student_id"),
        "career_recommendations",
        ["student_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_career_recommendations_student_id"), table_name="career_recommendations")
    op.drop_index(op.f("ix_career_recommendations_career_id"), table_name="career_recommendations")
    op.drop_table("career_recommendations")

    op.drop_column("user_preferences", "post_grad_preference")
    op.drop_column("user_preferences", "preferred_industries")
    op.drop_column("user_preferences", "target_salary")
    op.drop_column("user_preferences", "target_companies")
    op.drop_column("user_preferences", "preferred_programming_language")
    op.drop_column("user_preferences", "programming_languages")
    op.drop_column("user_preferences", "development_experience")

    op.drop_column("profiles", "graduation_year")
    op.drop_column("profiles", "location")
    op.drop_column("profiles", "college_name")
