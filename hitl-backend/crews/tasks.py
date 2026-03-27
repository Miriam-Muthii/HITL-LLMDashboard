"""
Task definitions for all Phase 1 agents.
Each CrewAI Task declares:
  - description: what the agent must do
  - expected_output: the exact structure the agent must return
  - agent: which agent executes it (enforces the sequencing contract)
  - output_pydantic: Pydantic model for structured output validation
"""
from crewai import Task, Agent
from pydantic import BaseModel, Field
from typing import Any


# ── Pydantic output schemas ───────────────────────────────────────────────────
# These define the structured output contract for each task.
# CrewAI will validate agent output against these before passing to the next task.

class ResearchOutput(BaseModel):
    """Structured output from the Researcher task."""
    topic: str
    summary: str
    key_findings: list[str] = Field(min_length=1)
    sources: list[str] = []
    confidence: float = Field(ge=0.0, le=1.0)
    unverified_claims: list[str] = []  # claims the researcher could not verify


class ReviewVerdict(str):
    PASS = "PASS"
    FLAG_FOR_HITL = "FLAG_FOR_HITL"
    REJECT = "REJECT"


class ReviewOutput(BaseModel):
    """Structured output from the Reviewer task."""
    verdict: str                        # PASS | FLAG_FOR_HITL | REJECT
    justification: str
    confidence: float = Field(ge=0.0, le=1.0)
    fact_check_results: list[dict[str, Any]] = []
    schema_valid: bool
    issues: list[str] = []
    requires_hitl: bool                 # True → write to HITL queue


# ── Task factory functions ────────────────────────────────────────────────────

def build_research_task(agent: Agent, topic: str) -> Task:
    """
    Research task — given to the Researcher agent.
    Produces a ResearchOutput Pydantic model.
    """
    return Task(
        description=(
            f"Research the following topic thoroughly: '{topic}'. "
            "Use web_search to find relevant information, document_fetch to retrieve "
            "key source documents, and structured_summary to organise your findings. "
            "You MUST: "
            "1. Search for at least 2 sources. "
            "2. List all sources used. "
            "3. Flag any claims you cannot verify in unverified_claims. "
            "4. Provide a confidence score between 0.0 and 1.0."
        ),
        expected_output=(
            "A JSON object matching the ResearchOutput schema: "
            "topic (str), summary (str), key_findings (list of strings, min 1), "
            "sources (list of URLs/identifiers), confidence (float 0-1), "
            "unverified_claims (list of strings, empty if all verified)."
        ),
        agent=agent,
        output_pydantic=ResearchOutput,
    )


def build_review_task(agent: Agent, context_tasks: list[Task]) -> Task:
    """
    Review task — given to the Reviewer agent.
    Receives the output of previous tasks as context.
    Produces a ReviewOutput Pydantic model.
    """
    return Task(
        description=(
            "Review the research output provided in context. "
            "You MUST: "
            "1. Use fact_check on at least 2 key findings from the research. "
            "2. Use output_validator to confirm the research output matches the ResearchOutput schema. "
            "3. Produce a verdict: PASS if confidence >= 0.7 and no critical issues, "
            "   FLAG_FOR_HITL if confidence is 0.4-0.7 or there are unverified claims, "
            "   REJECT if confidence < 0.4 or schema is invalid. "
            "4. Set requires_hitl=True if verdict is FLAG_FOR_HITL."
        ),
        expected_output=(
            "A JSON object matching the ReviewOutput schema: "
            "verdict (PASS|FLAG_FOR_HITL|REJECT), justification (str), "
            "confidence (float 0-1), fact_check_results (list), "
            "schema_valid (bool), issues (list), requires_hitl (bool)."
        ),
        agent=agent,
        context=context_tasks,          # reviewer sees researcher output
        output_pydantic=ReviewOutput,
    )
