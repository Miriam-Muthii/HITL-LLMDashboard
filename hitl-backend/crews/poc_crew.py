"""
POC Crew — Researcher + Reviewer
Two-agent proof-of-concept that proves the orchestration loop works end-to-end.
No Guardian integration, no real memory — just the core sequencing pattern.

Run directly:  python -m crews.poc_crew
"""
from __future__ import annotations

import json
from crewai import Crew, Process

from agents import build_researcher, build_reviewer
from crews.tasks import build_research_task, build_review_task, ResearchOutput, ReviewOutput
from models.task import TaskPayload, TaskStatus, AgentOutput, AgentRole, GuardianScore


def run_poc_crew(topic: str, task_payload: TaskPayload | None = None) -> dict:
    """
    Runs the two-agent POC crew for a given research topic.

    Args:
        topic: The research topic to investigate.
        task_payload: Optional existing TaskPayload to update with results.
                      If None, a new one is created.

    Returns:
        dict with keys: task_id, research_output, review_output, requires_hitl, status
    """
    # Build agents (each gets only its declared tool manifest)
    researcher = build_researcher()
    reviewer = build_reviewer()

    # Build tasks — sequenced: research → review
    research_task = build_research_task(agent=researcher, topic=topic)
    review_task = build_review_task(agent=reviewer, context_tasks=[research_task])

    # Assemble the crew — sequential process enforces task order
    crew = Crew(
        agents=[researcher, reviewer],
        tasks=[research_task, review_task],
        process=Process.sequential,   # researcher runs first, reviewer second
        verbose=True,
    )

    # Kick off the crew
    result = crew.kickoff()

    # Extract structured Pydantic outputs from each task
    research_out: ResearchOutput = research_task.output.pydantic
    review_out: ReviewOutput = review_task.output.pydantic

    # Update or create the TaskPayload for Redis
    if task_payload is None:
        task_payload = TaskPayload(
            task_type="research_and_review",
            input_data={"topic": topic},
        )

    # Attach agent outputs to the payload
    task_payload.agent_outputs = [
        AgentOutput(
            agent_role=AgentRole.RESEARCHER,
            task_type="research",
            result=research_out.model_dump(),
            tool_calls=["web_search", "document_fetch", "structured_summary"],
            guardian_score=GuardianScore.mock_safe() if research_out.confidence >= 0.7
                           else GuardianScore.mock_caution(),
            requires_hitl=False,
        ),
        AgentOutput(
            agent_role=AgentRole.REVIEWER,
            task_type="review",
            result=review_out.model_dump(),
            tool_calls=["fact_check", "output_validator"],
            guardian_score=GuardianScore.mock_safe(),
            requires_hitl=review_out.requires_hitl,
        ),
    ]

    # Set final status based on reviewer verdict
    if review_out.verdict == "PASS":
        task_payload.status = TaskStatus.COMPLETED
        task_payload.final_output = research_out.model_dump()
    elif review_out.verdict == "FLAG_FOR_HITL":
        task_payload.status = TaskStatus.AWAITING_HITL
        task_payload.final_output = research_out.model_dump()
    else:  # REJECT
        task_payload.status = TaskStatus.FAILED
        task_payload.final_output = {"error": "Rejected by reviewer", "issues": review_out.issues}

    return {
        "task_id": task_payload.id,
        "research_output": research_out.model_dump(),
        "review_output": review_out.model_dump(),
        "requires_hitl": review_out.requires_hitl,
        "status": task_payload.status.value,
        "task_payload": task_payload,
    }


if __name__ == "__main__":
    # Quick smoke test — run the POC crew against a mock topic
    result = run_poc_crew(topic="AI safety in agentic systems")
    print("\n" + "="*60)
    print("POC CREW RESULT")
    print("="*60)
    print(f"Task ID:       {result['task_id']}")
    print(f"Status:        {result['status']}")
    print(f"Requires HITL: {result['requires_hitl']}")
    print(f"\nResearch Output:\n{json.dumps(result['research_output'], indent=2)}")
    print(f"\nReview Output:\n{json.dumps(result['review_output'], indent=2)}")
