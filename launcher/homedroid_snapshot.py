"""Reduce a locally supplied HomeDroid GET /api/status or /api/overview result. No network access."""
from datetime import datetime, timezone
import sys
import json


def snapshot(payload, observed):
    stamp = datetime.fromisoformat(observed.replace("Z", "+00:00"))
    if stamp.tzinfo is None or stamp > datetime.now(timezone.utc):
        raise ValueError("Invalid observation time")
    if not isinstance(payload, dict):
        raise ValueError("Expected object")
    status = payload.get("status", payload)
    if not isinstance(status, dict) or type(status.get("running")) is not bool:
        raise ValueError("Missing server status")
    metrics = []

    def add(key, label, value, unit=""):
        metrics.append(dict(id=key, label=label, value=value, unit=unit))

    def integer(value):
        if type(value) is not int or not 0 <= value <= 10**12:
            raise ValueError("Invalid measurement")
        return value

    if "services" in payload:
        services = payload["services"]
        if not isinstance(services, list) or len(services) > 1024:
            raise ValueError("Invalid service list")
        states = []
        restarts = 0
        for service in services:
            if not isinstance(service, dict) or service.get("state") not in ("starting", "running", "backoff", "stopped"):
                raise ValueError("Unknown service state")
            states.append(service["state"])
            restarts += integer(service["restarts"])
        add("running", "Running services", states.count("running"))
        add("total", "Total services", len(states))
        add("backoff", "Awaiting restart", states.count("backoff"))
        add("restarts", "Restarts", integer(restarts))
    add("server", "Server running", int(status["running"]))
    for prefix, label in (("ram", "RAM used"), ("storage", "Storage used")):
        free = integer(status[prefix + "FreeMb"])
        total = integer(status[prefix + "TotalMb"])
        if not total or free > total:
            raise ValueError("Invalid capacity")
        add(prefix, label, round(100 * (total - free) / total, 1), "%")
    battery = status.get("battery", -1)
    if battery != -1:
        if integer(battery) > 100:
            raise ValueError("Invalid battery")
        add("battery", "Battery", battery, "%")
    return dict(schema="visor.project/1", id="hd-snapshot", name="HomeDroid",
                updated=stamp.isoformat(timespec="milliseconds"), metrics=metrics)


if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError("Expected timestamp")
        raw = sys.stdin.buffer.read(1048577)
        if len(raw) > 1048576:
            raise ValueError("Payload too large")
        result = snapshot(json.loads(raw), sys.argv[1])
    except (ValueError, KeyError, TypeError, RecursionError, OverflowError):
        sys.exit("Invalid snapshot or observation time. No data exported.")
    print(json.dumps(result, ensure_ascii=False))
