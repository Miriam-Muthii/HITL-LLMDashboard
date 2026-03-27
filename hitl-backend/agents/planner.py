"""
Planner Agent — Phase 1
Role: Take researcher output and produce a structured execution plan.
Tool manifest: structured_summary only — planner works from what it is given,
               it does not search or fetch independently.
HITL trigger: always — plans require human sign-off before execution.
"""
from crewai import Agent
from tools.manifest import get_tools_for_agent


def build_planner() -> Agent:
    """
    Constructs the Planner agent with its explicit tool manifest.
    Deliberately restricted to structured_summary only — the planner
    must reason from researcher output, not go off and gather new data.
    """
    return Agent(
        role="Strategic Planner",
        goal=(
            "Analyse the researcher's findings and produce a clear, sequenced "
            "execution plan. Each step must be actionable, have a defined owner "
            "(agent role), and include success criteria. "
            "Identify dependencies between steps and flag risks."
        ),
        backstory=(
            "You are a strategic planner who turns research into action. "
            "You think in sequences, dependencies, and outcomes. "
            "You never skip steps and always make your reasoning explicit. "
            "You do not gather new information — you work with what the researcher provides."
        ),
        tools=get_tools_for_agent("planner"),  # manifest-enforced: structured_summary only
        verbose=True,
        allow_delegation=False,
        max_iter=2,
    )
