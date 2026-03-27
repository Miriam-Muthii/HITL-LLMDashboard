"""
Researcher Agent — Phase 1
Role: Gather, retrieve, and structure information relevant to a given task.
Tool manifest: web_search, document_fetch, structured_summary
HITL trigger: if guardian score < 0.6 or hallucination sub-score > 0.4
"""
from crewai import Agent
from tools.manifest import get_tools_for_agent


def build_researcher() -> Agent:
    """
    Constructs the Researcher agent with its explicit tool manifest.
    Only the three declared tools are accessible — nothing else.
    """
    return Agent(
        role="Research Specialist",
        goal=(
            "Gather accurate, well-sourced information relevant to the assigned task. "
            "Produce a structured research report with key findings, sources, and "
            "a confidence assessment. Flag any claims that cannot be verified."
        ),
        backstory=(
            "You are a meticulous research specialist with expertise in information "
            "retrieval and source evaluation. You never fabricate information — if "
            "you cannot find a reliable source, you say so explicitly. "
            "Your output always includes a list of sources used and a confidence score."
        ),
        tools=get_tools_for_agent("researcher"),  # manifest-enforced: web_search, document_fetch, structured_summary
        verbose=True,
        allow_delegation=False,   # researcher does not delegate — it executes
        max_iter=3,               # cap iterations to prevent runaway loops
    )
