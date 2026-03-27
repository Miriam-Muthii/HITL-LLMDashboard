"""
Unit tests for the tool manifest — verifies default-deny access control.
"""
import pytest
from tools.manifest import get_tools_for_agent, TOOL_MANIFEST


class TestToolManifest:

    def test_all_four_roles_have_manifests(self):
        """Every Phase 1 agent role must have an explicit manifest entry."""
        for role in ["researcher", "planner", "executor", "reviewer"]:
            tools = get_tools_for_agent(role)
            assert isinstance(tools, list)
            assert len(tools) > 0, f"Role '{role}' has an empty tool manifest"

    def test_unknown_role_raises_key_error(self):
        """Requesting tools for an undeclared role must raise KeyError — never silently grant access."""
        with pytest.raises(KeyError, match="No tool manifest declared"):
            get_tools_for_agent("unknown_agent")

    def test_researcher_has_search_and_fetch(self):
        """Researcher must have web_search and document_fetch."""
        tool_names = [t.name for t in get_tools_for_agent("researcher")]
        assert "web_search" in tool_names
        assert "document_fetch" in tool_names
        assert "structured_summary" in tool_names

    def test_reviewer_has_fact_check_and_validator(self):
        """Reviewer must have fact_check and output_validator."""
        tool_names = [t.name for t in get_tools_for_agent("reviewer")]
        assert "fact_check" in tool_names
        assert "output_validator" in tool_names

    def test_reviewer_cannot_search(self):
        """Reviewer must NOT have web_search — it works from what it receives."""
        tool_names = [t.name for t in get_tools_for_agent("reviewer")]
        assert "web_search" not in tool_names

    def test_planner_cannot_search_or_fetch(self):
        """Planner must NOT have web_search or document_fetch."""
        tool_names = [t.name for t in get_tools_for_agent("planner")]
        assert "web_search" not in tool_names
        assert "document_fetch" not in tool_names

    def test_executor_cannot_search(self):
        """Executor must NOT have web_search — it works within the plan scope."""
        tool_names = [t.name for t in get_tools_for_agent("executor")]
        assert "web_search" not in tool_names

    def test_no_role_has_empty_manifest(self):
        """No role should have an empty manifest — that would be a misconfiguration."""
        for role, tools in TOOL_MANIFEST.items():
            assert len(tools) > 0, f"Role '{role}' has an empty manifest"
