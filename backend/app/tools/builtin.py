from datetime import datetime

from app.tools.base import ToolBase


class TimeTool(ToolBase):
    name = "time_tool"
    description = "Return current local time."
    schema = {
        "type": "object",
        "properties": {},
    }

    def run(self, args: dict) -> dict:
        return {
            "now": datetime.now().isoformat(timespec="seconds"),
            "timezone": "local",
        }


class MockSearchTool(ToolBase):
    name = "mock_search_tool"
    description = "Return mocked search results."
    schema = {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Search query",
            }
        },
        "required": ["query"],
    }

    def run(self, args: dict) -> dict:
        query = str(args.get("query", "")).strip() or "no-query"
        return {
            "query": query,
            "results": [
                f"{query} - sample result A",
                f"{query} - sample result B",
                f"{query} - sample result C",
            ],
        }


BUILTIN_TOOLS: list[ToolBase] = [TimeTool(), MockSearchTool()]
