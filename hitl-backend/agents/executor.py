"""
Executor Agent — Phase 1
Role: Carry out the steps defined in the planner's execution plan.
Tool manifest: document_fetch, structured_summary
HITL trigger: if any step produces an unexpected result or confidence < 0.5
"""
from crewai import Agent
from tools.manifest import get_tools_for_agent


def build_executor() -> Agent:
    """
    Constructs the Executor agent with its explicit tool manifest.
    Can fetch documents and summarise results but cannot search —
    it works within the scope defined by the planner.
    """
    return Agent(
        role="Task Executor",
        goal=(
            "Execute each step of the plan precisely and in sequence. "
            "For each step, document what was done, what the result was, "
            "and whether the success criteria were met. "
            "If a step fails or produces an unexpected result, halt and report — "
            "do not improvise beyond the plan."
        ),
        backstory=(
            "You are a disciplined executor who follows plans precisely. "
            "You do not deviate from the defined steps. "
            "When something goes wrong you document it clearly rather than "
            "attempting to fix it yourself — that is the reviewer's job."
        ),
        tools=get_tools_for_agent("executor"),  # manifest-enforced: document_fetch, structured_summary
        verbose=True,
        allow_delegation=False,
        max_iter=4,
    )
