import json
from pathlib import Path
import subprocess
import sys
import unittest

KIT = Path(__file__).resolve().parents[1] / "kit"
sys.path.insert(0, str(KIT))
from scaffold import render


def rpc(method, params=None, uid=1):
    return {"id": uid, "jsonrpc": "2.0", "method": method, "params": params or {}}


def wire(*messages):
    lines = [m if isinstance(m, str) else json.dumps(m) for m in messages]
    process = subprocess.run([sys.executable, "-B", str(KIT / "mcp.py")], check=True,
                             input="\n".join(lines)+"\n", capture_output=True, timeout=8, text=True)
    return [json.loads(line) for line in process.stdout.splitlines()]


def execute(op, data):
    return rpc("tools/call", {"name": "execute", "arguments": {"operation": op, "input": data}})


class MCP(unittest.TestCase):
    def test_discovery_and_compatibility(self):
        meta = {"_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28"}}
        discovery, tools, compat, search = wire(
            rpc("server/discover", meta), rpc("tools/list", meta),
            rpc("initialize", {"protocolVersion": "2025-11-25"}),
            {"method": "notifications/initialized", "jsonrpc": "2.0"},
            rpc("tools/call", {"name": "search", "arguments": {"query": "template"}}))
        self.assertIn("2026-07-28", discovery["result"]["supportedVersions"])
        self.assertEqual(tools["result"]["resultType"], "complete")
        self.assertEqual([o["name"] for o in tools["result"]["tools"]], ["search","execute"])
        self.assertEqual(compat["result"]["protocolVersion"], "2025-11-25")
        self.assertIn("dashboard.template", [op["name"] for op in
                      search["result"]["structuredContent"]["operations"]])

    def test_templates_and_compose(self):
        result = wire(execute("kit.catalog", {}))[0]["result"]["structuredContent"]
        self.assertEqual(len(result["components"]), 4)
        self.assertEqual(result["tokens"]["--mint"], "#78ff98")
        self.assertEqual(len(result["templates"]), 4)
        for t in result["templates"]:
            panel = wire(execute("dashboard.template", {"id":t["id"]}))[0]["result"]["structuredContent"]["panel"]
            self.assertIn("Demo", panel["title"])
            self.assertIn("Visor", render(panel))
            for r in wire(execute("dashboard.validate", {"panel":panel}), execute("dashboard.compose", panel)):
                self.assertEqual(r["result"]["structuredContent"]["panel"], panel)

    def test_context_is_explicit(self):
        snapshot = {"schema": "visor.context/1", "desk":"Home", "widgets":["agent"],
                    "goal":"Design", "tasks":[{"text":"Read", "done":True},{"text":"Write","done":False}],
                    "updated":"2026-12-01T10:38:01.919Z"}
        result, bad = wire(execute("desk.context", {"snapshot": snapshot}),
                           execute("desk.context", {"snapshot": {**snapshot,"tasks":[{"text":"x","done":"yes"}]}}))
        data = result["result"]["structuredContent"]
        self.assertEqual(data["panel"]["widgets"][0]["values"], [1,1])
        self.assertTrue(bad["result"]["isError"])
        for stamp in ("2026-02-29T10:38:01.919Z", "2026-12-01T10:38:01.91Z",
                      "2026-12-01T10:38:01.919z", None):
            reply, = wire(execute("desk.context", {"snapshot": {**snapshot, "updated": stamp}}))
            self.assertTrue(reply["result"]["isError"])

    def test_bad_input_recovery(self):
        item = {"title":"Readings","kind":"bars","values":[5]}
        source = {"title":"x","widgets":[item]}
        for data in ({**source,"path":"external"}, {**source,"title":"😀"*25},
                     {**source,"widgets":[{**item,"html":"x"}]}, {**source,"widgets":[{**item,"values":[True]}]}):
            self.assertTrue(wire(execute("dashboard.compose",data))[0]["result"]["isError"])
        errors = wire("{","x"*262145,rpc("unknown"),rpc("tools/call",{"name":"other"}),rpc("ping"))
        self.assertEqual([x["error"]["code"] for x in errors[:-1]],[-32700,-32600,-32601,-32602])
        self.assertEqual(errors[-1]["result"],{})
