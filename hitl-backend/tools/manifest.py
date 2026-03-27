"""
Tool Manifest — default-deny access control for agent tools.

Architecture principle:
  Every agent has an EXPLICIT list of tools it may call.
  Nothing outside the manifest is accessible at runtime.
  This is enforced by passing only the declared tools to the CrewAI Agent constructor.

Why this matters:
  CrewAI agents with unrestricted tool access can call anything in scope.
  In a production agentic system this is a security and audit risk.
  The manifest pattern makes tool access code-reviewable and auditable.
"""
from crewai.tools import BaseTool
from .mock_tools import (
    WebSearchMockTool,
    DocumentFetchMockTool,
    StructuredSummaryTool,
    FactCheckMockTool,
    OutputValidatorTool,
)

# ── Instantiate tools once — shared across agents that share access ───────────
_web_search       = WebSearchMockTool()
_doc_fetch        = DocumentFetchMockTool()
_structured_summary = StructuredSummaryTool()
_fact_check       = FactCheckMockTool()
_output_validator = OutputValidatorTool()


# ── Per-agent manifests ───────────────────────────────────────────────────────
# Each entry is the COMPLETE and ONLY set of tools that agent may use.
# Pass manifest[role] directly to Agent(tools=...).

TOOL_MANIFEST: dict[str, list[BaseTool]] = {
    "researcher": [
        _web_search,        # search for information
        _doc_fetch,         # retrieve source documents
        _structured_summary,# produce structured summaries
    ],
    "planner": [
        _structured_summary,# read researcher output and plan steps
        # No search — planner works from researcher output only
    ],
    "executor": [
        _doc_fetch,         # fetch documents needed for execution
        _structured_summary,# summarise execution results
    ],
    "reviewer": [
        _fact_check,        # verify claims in agent output
        _output_validator,  # validate output structure against schema
        # No search, no fetch — reviewer works from what it is given
    ],
}


def get_tools_for_agent(role: str) -> list[BaseTool]:
    """
    Returns the declared tool list for a given agent role.
    Raises KeyError if the role has no manifest entry — fail loudly,
    never silently grant access.
    """
    if role not in TOOL_MANIFEST:
        raise KeyError(
            f"No tool manifest declared for agent role '{role}'. "
            f"Add an explicit entry to TOOL_MANIFEST before using this agent."
        )
    return TOOL_MANIFEST[role]
