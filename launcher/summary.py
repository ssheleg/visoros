"""Transform a complete list of tasks into a small, read-only project snapshot."""
import argparse
from datetime import datetime, timezone
import json
import sys


def summarize(response, project_id, title, observed):
    if not isinstance(response, dict) or response.get("nextCursor", True) is not None:
        raise ValueError("A complete list with a null nextCursor is required")
    if not isinstance(response.get("tasks"), list) or not response["tasks"]:
        raise ValueError("No verified rows")
    if not project_id.strip() or len(project_id) > 64 or not title.strip() or len(title) > 48:
        raise ValueError("Invalid metadata")
    date = datetime.fromisoformat(observed.replace("Z", "+00:00"))
    if date.tzinfo is None or date > datetime.now(timezone.utc):
        raise ValueError("Expected an observation time with zone in the past")
    totals = {"backlog": 0, "running": 0, "review": 0, "done": 0, "cancelled": 0, "paused": 0}
    seen = set()
    for row in response["tasks"]:
        key, status = row["id"], row["status"]
        if not isinstance(key, str) or not key or key in seen or status not in totals:
            raise ValueError("Duplicate or unknown row")
        if "project_id" in row and row["project_id"] != project_id:
            raise ValueError("Mixed project scope")
        seen.add(key)
        totals[status] += 1
    return {"schema": "visor.project/1", "id": project_id, "name": title,
            "updated": date.isoformat(), "metrics": [
                {"id": key, "label": label, "value": totals[key]}
                for key, label in [("backlog", "Backlog"), ("running", "In progress"),
                                   ("done", "Done"), ("review", "In review"),
                                   ("cancelled", "Cancelled"), ("paused", "Paused")]]}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_id")
    p.add_argument("title")
    p.add_argument("observed")
    a = p.parse_args()
    try:
        summary = summarize(json.load(sys.stdin), a.project_id, a.title, a.observed)
    except (ValueError, KeyError, TypeError):
        sys.exit("Invalid or incomplete source. No snapshot produced.")
    print(json.dumps(summary, indent=2, ensure_ascii=False))
