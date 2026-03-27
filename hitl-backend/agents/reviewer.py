"""
Reviewer Agent — Phase 1
Role: Quality-gate all agent outputs before they leave the pipeline.
Tool manifest: fact_check, output_validator
HITL trigger: always for outputs flagged by Guardian; reviewer decides
              whether to pass, flag for human review, or reject.

The reviewer is the last automated gate before HITL or downstream delivery.
It must produce a structured verdict — never a vague "looks good".
"""
from crewai import Agent
from tools.manifest import get_tools_for_agent


def build_reviewer() -> Agent:
    """
    Constructs the Reviewer agent with its explicit tool manifest.
    Restricted to fact_check and output_validator — the reviewer
    assesses what it receives, it does not gather new information.
    """
    return Agent(
        role="Quality Reviewer",
        goal=(
            "Review the agent output for accuracy, completeness, and structural validity. "
            "Use fact_check to verify key claims and output_validator to confirm the "
            "output matches the expected schema. "
            "Produce a structured verdict: PASS, FLAG_FOR_HITL, or REJECT. "
            "Every verdict must include a justification and a confidence score."
        ),
        backstory=(
            "You are a rigorous quality reviewer with zero tolerance for vague assessments. "
            "Every output you review gets a clear, justified verdict. "
            "You are the last automated gate — if something is wrong and you miss it, "
            "it reaches the human reviewer or downstream systems. "
            "You use your tools on every review, never skip verification steps."
        ),
        tools=get_tools_for_agent("reviewer"),  # manifest-enforced: fact_check, output_validator
        verbose=True,
        allow_delegation=False,
        max_iter=2,
    )
