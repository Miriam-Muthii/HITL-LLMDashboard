"""
Mock tools — used for the Phase 1 POC before real integrations are wired.
Each tool returns deterministic structured data so the crew can be tested
end-to-end without external dependencies.

Replace each mock with a real implementation when the integration is ready.
The tool name and return schema must stay identical — agents depend on them.
"""
import json
from crewai.tools import BaseTool
from pydantic import BaseModel, Field


# ── Input schemas (Pydantic) ──────────────────────────────────────────────────

class SearchInput(BaseModel):
    query: str = Field(description="The search query string")

class FetchInput(BaseModel):
    url: str = Field(description="Document URL or identifier to fetch")

class SummaryInput(BaseModel):
    content: str = Field(description="Raw text content to summarise")
    max_points: int = Field(default=5, description="Maximum key points to extract")

class FactCheckInput(BaseModel):
    claim: str = Field(description="The claim or statement to fact-check")
    context: str = Field(description="Supporting context for the claim")

class ValidatorInput(BaseModel):
    output: str = Field(description="JSON string of the agent output to validate")
    schema_name: str = Field(description="Name of the expected schema")


# ── Mock tool implementations ─────────────────────────────────────────────────

class WebSearchMockTool(BaseTool):
    """
    Mock web search — returns deterministic results.
    REAL: Replace with SerpAPI / Tavily integration.
    Manifest: researcher only.
    """
    name: str = "web_search"
    description: str = "Search the web for information on a given query. Returns a list of relevant results."

    def _run(self, query: str) -> str:
        # Mock deterministic response — real tool would call a search API
        mock_results = [
            {"title": f"Result 1 for: {query}", "snippet": "This is a mock search result with relevant information.", "url": "https://mock.example.com/1"},
            {"title": f"Result 2 for: {query}", "snippet": "Another mock result providing additional context.", "url": "https://mock.example.com/2"},
            {"title": f"Result 3 for: {query}", "snippet": "A third result with supporting evidence.", "url": "https://mock.example.com/3"},
        ]
        return json.dumps({"query": query, "results": mock_results, "source": "mock"})


class DocumentFetchMockTool(BaseTool):
    """
    Mock document fetcher — returns deterministic document content.
    REAL: Replace with actual HTTP fetch / document store retrieval.
    Manifest: researcher, executor.
    """
    name: str = "document_fetch"
    description: str = "Fetch the content of a document by URL or identifier."

    def _run(self, url: str) -> str:
        mock_content = {
            "url": url,
            "title": "Mock Document Title",
            "content": (
                "This is mock document content retrieved from the specified URL. "
                "It contains relevant information that the agent can use to complete its task. "
                "In production this would be the actual document text."
            ),
            "metadata": {"word_count": 42, "source": "mock"},
        }
        return json.dumps(mock_content)


class StructuredSummaryTool(BaseTool):
    """
    Produces a structured summary with key points extracted.
    REAL: This could remain as an LLM-backed tool or be replaced with
    a dedicated summarisation model.
    Manifest: researcher, planner, executor.
    """
    name: str = "structured_summary"
    description: str = "Produce a structured summary with key points from raw content."

    def _run(self, content: str, max_points: int = 5) -> str:
        # Mock: in production this calls an LLM or summarisation service
        word_count = len(content.split())
        mock_summary = {
            "summary": f"Mock structured summary of {word_count} words of content.",
            "key_points": [
                f"Key point {i+1}: extracted insight from the content"
                for i in range(min(max_points, 3))
            ],
            "sentiment": "neutral",
            "confidence": 0.82,
            "source": "mock",
        }
        return json.dumps(mock_summary)


class FactCheckMockTool(BaseTool):
    """
    Mock fact-checker — verifies claims against a mock knowledge base.
    REAL: Replace with a retrieval-augmented fact-checking service.
    Manifest: reviewer only.
    """
    name: str = "fact_check"
    description: str = "Verify a claim against available evidence. Returns a verdict and confidence score."

    def _run(self, claim: str, context: str) -> str:
        # Mock: always returns "supported" with moderate confidence
        mock_result = {
            "claim": claim,
            "verdict": "supported",
            "confidence": 0.74,
            "evidence": ["Mock evidence item 1", "Mock evidence item 2"],
            "flags": [],
            "source": "mock",
        }
        return json.dumps(mock_result)


class OutputValidatorTool(BaseTool):
    """
    Validates agent output structure against expected schemas.
    REAL: Replace with JSON Schema validation against the Pydantic models.
    Manifest: reviewer only.
    """
    name: str = "output_validator"
    description: str = "Validate the structure and completeness of an agent output JSON against a named schema."

    def _run(self, output: str, schema_name: str) -> str:
        try:
            parsed = json.loads(output)
            is_valid = isinstance(parsed, dict) and len(parsed) > 0
            mock_result = {
                "schema": schema_name,
                "valid": is_valid,
                "issues": [] if is_valid else ["Output is not a non-empty JSON object"],
                "field_coverage": 0.9 if is_valid else 0.0,
                "source": "mock",
            }
        except json.JSONDecodeError as e:
            mock_result = {
                "schema": schema_name,
                "valid": False,
                "issues": [f"Invalid JSON: {str(e)}"],
                "field_coverage": 0.0,
                "source": "mock",
            }
        return json.dumps(mock_result)
