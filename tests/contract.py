"""Opt-in request validation. From the project root run
  python3 tests/contract.py /path/to/mcpjam-openapi.json
Requires Node 24.12+, Python 3.10+ and jsonschema >= 4.18. No network or credentials.
The fixture runs staging, 20 launches and paginated collection in a temporary directory.
It tests outbound requests only. Mock responses cannot establish live compatibility.
"""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, unquote, urlsplit

from jsonschema import Draft202012Validator
from referencing import Registry

ROOT = Path(__file__).resolve().parents[1]

# Capture the actual serializer (method, query string, headers, and JSON).
# Replace fetch before importing the client and never pass through to the network.
MOCK = r"""
import assert from 'node:assert/strict'
const wire = []
let fixture
globalThis.fetch = async (url, init) => {
  const u = new URL(url)
  assert.equal(u.origin,'https://app.mcpjam.com')
  assert(u.pathname.startsWith('/api/v1/') && !u.hash)
  const path = u.pathname.slice('/api/v1'.length) + u.search
  const headers = new Headers(init.headers)
  assert.equal(headers.get('authorization'), 'Bearer sk_contract_fixture')
  const key = headers.get('idempotency-key') ?? undefined
  const body = init.body === undefined ? undefined : JSON.parse(init.body)
  if (body !== undefined) assert.equal(headers.get('content-type'),'application/json')
  wire.push({path,method:init.method.toLowerCase(),body,key})
  return Response.json(await fixture.request(path,body,key,init.method))
}
const {simulation,fixtureKey} = await import('./tests/mock.ts')
const {api,connect,stage,launch,collect} = await import('./src/swarm.ts')
fixture = simulation('full')
const {cfg} = fixture
const req = api('sk_contract_fixture'), dir = process.env.FIXTURE_DIR
const original = fixture.request
const serverPath = '/projects/' + cfg.projectId + '/servers'
for (const id of Object.keys(cfg.environments)) {
  let saved
  fixture.request = async (path, body, key, method) => {
    if (path === '/projects') return {items:[{id:cfg.projectId,visibility:'private'}]}
    if (path === serverPath && !body) return {items: saved ? [saved] : []}
    if (path === serverPath) {
      assert.deepEqual(body.headers,id==='exa'?{'x-api-key':'fixture-exa'}:{Authorization:'Bearer fixture-'+id})
      saved = {...body, id, projectId:cfg.projectId, headers:undefined,updatedAt:1}
      return saved
    }
    if (path === serverPath + '/' + id) {
      if(method==='PATCH') saved.updatedAt++
      return saved
    }
    return original(path, body, key)
  }
  assert((await connect(cfg.projectId, id, req, fixtureKey)).created)
  assert.equal((await connect(cfg.projectId, id, req, fixtureKey, true)).connection.updatedAt,2)
}
fixture.request = original
const staged = await stage(cfg,req,dir,fixtureKey)
assert.equal(staged.staged,20)
cfg.approvalReference='mock'
cfg.approvedFingerprint=staged.fingerprint
const started = await launch(cfg,req,dir,'RUN-'+cfg.maxSessions+'-'+cfg.batch,fixtureKey)
assert.equal(started.runIds.length,20)
assert.equal(Object.keys(await collect(cfg,req,dir)).length,20)
assert.equal(wire.filter(r => r.path.includes('afterMessageIndex=')).length,100)
assert.equal(wire.filter(r => r.path.includes('/trace?')).length,100)
process.stdout.write(JSON.stringify(wire))
"""


def requests():
    with TemporaryDirectory(prefix="hosted-contract-") as tmp:
        run = subprocess.run(
            ["node", "--input-type=module", "-e", MOCK], check=True,
            env={"PATH": os.environ["PATH"], "FIXTURE_DIR": tmp},
            cwd=ROOT, text=True, stdout=subprocess.PIPE, timeout=90)
        return json.loads(run.stdout)


def validate(spec, wire):
    if not spec.get("openapi", "").startswith("3.1."):
        raise ValueError("Expected an MCPJam OpenAPI 3.1 document")
    def deref(obj):
        if "$ref" in obj:
            ref = obj["$ref"]
            if not ref.startswith("#/"):
                raise ValueError("Only local schema references are allowed")
            obj = spec
            for key in ref[2:].split("/"):
                obj = obj[key.replace("~1", "/").replace("~0", "~")]
        return obj

    def check(value, schema, where):
        # Keep local component references resolvable and disable remote retrieval.
        validator = Draft202012Validator(
            {"components": spec["components"], **schema}, registry=Registry())
        for error in validator.iter_errors(value):
            errors[f"{label} | {where}{error.json_path[1:]} | {error.message}"] += 1

    errors, counts = Counter(), Counter()
    routes = []
    for path, item in spec["paths"].items():
        parts = path.split("/")
        pattern = "/".join("(?P<" + part[1:-1] + ">[^/]+)" if part.startswith("{")
                           else re.escape(part) for part in parts)
        routes.append((path, re.compile(pattern), item))
    routes.sort(key=lambda r: r[0].count("{"))
    for req in wire:
        url, method = urlsplit(req["path"]), req["method"]
        for template, pattern, item in routes:
            match = pattern.fullmatch(url.path)
            if match:
                break
        else:
            errors["Unknown path " + url.path] += 1
            continue
        label = method.upper() + " " + template
        counts[label] += 1
        if method not in item:
            errors[label + " | unknown method"] += 1
            continue
        op = item[method]
        params = {}
        for field in item.get("parameters", []) + op.get("parameters", []):
            p = deref(field)
            params[p["in"], p["name"]] = p
        fields = {
            "path": {k: [unquote(v)] for k, v in match.groupdict().items()},
            "query": parse_qs(url.query, keep_blank_values=True, strict_parsing=True),
            "header": {"Idempotency-Key": [req["key"]]} if "key" in req else {},
        }
        for kind, values in fields.items():
            for key, seq in values.items():
                where = f"{kind}.{key}"
                if (kind, key) not in params or len(seq) != 1:
                    errors[f"{label} | unknown or repeated {where}"] += 1
                    continue
                schema = deref(params[kind, key]["schema"])
                value = seq[0]
                # Query and path values are serialized strings in HTTP.
                if schema.get("type") == "integer" and re.fullmatch(r"-?[0-9]+", value):
                    value = int(value)
                if schema.get("type") == "boolean" and value in ("true", "false"):
                    value = value == "true"
                check(value, schema, where)
        for (kind, key), p in params.items():
            if p.get("required") and key not in fields.get(kind, {}):
                errors[f"{label} | missing {kind}.{key}"] += 1
        body = deref(op.get("requestBody", {}))
        if "body" in req:
            content = body.get("content", {}).get("application/json")
            if not content:
                errors[label + " | unexpected JSON body"] += 1
            else:
                check(req["body"], content["schema"], "body")
        elif body.get("required"):
            errors[label + " | required JSON body missing"] += 1
    return counts, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("openapi", type=Path, help="Local MCPJam OpenAPI 3.1 JSON file")
    spec = json.loads(parser.parse_args().openapi.read_text(encoding="utf-8"))
    wire = requests()
    counts, errors = validate(spec, wire)
    for name, count in sorted(counts.items()):
        print(f"{count:4}  {name}")
    if errors:
        for msg, count in errors.items():
            print(f"FAIL ({count}) {msg}")
        raise SystemExit(1)
    print(f"Validated {len(wire)} mocked requests across {len(counts)} operations.")
