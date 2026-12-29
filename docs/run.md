# Operator guide

[Benchmark overview](../README.md) · [Method](method.md) · [Endpoint checks](diagnostics.md)

Run commands at the repository root. Use a fresh checkout or a separate worktree to keep earlier experiments and local results intact. Node 24.12+ is required. The offline path has no package dependencies.

## Import the evaluation tasks

Run `npm run setup -- /path/to/MCPJam-Laptop.md` with the private handoff outside the checkout. Alternatively, pass `/path/to/MCPJam-Hosted.zip` from the first draft. The ZIP reader requires `unzip` and reads only the three JSON files under `hosted/cases/`. Run the current code from GitHub. For automation, `npm run setup -- -` accepts the handoff or its task array on standard input.

Setup verifies the reviewed digest of the tasks, roster and protocol. It writes `.local/bank.json` with owner-only permissions and initializes `.local/live.json` without overwriting existing settings. Repeating the same setup preserves local changes to the live config. Use a fresh checkout for a different bank. The handoff contains answers and grants no API access.

The same `hosted v1` handoff works with the revised roster. The digest for these 20 cases, the protocol and the five current endpoints is `665e787963287ddb65961f1bff5c0d05df3deb4438f5f7e032eff28e07b246e3`. Previous digests cover different rosters or endpoint settings. This revision limits authenticated Exa and Parallel to search and page reading. For an existing checkout, preserve old batches and use a fresh batch ID. Match the environment keys in [the current template](../configs/live.example.json), recheck the saved URLs and tools, and clear previous approval fields. Never transfer a previous fingerprint or approval to the new plan.

Without the handoff, the CLI uses the synthetic bank and blocks staging, launch, collection and grading of live sessions. Run `npm run doctor` to check Node, gcloud availability, configuration presence, credential source and case bank. It does not read a secret or issue an MCP request.

## Five-minute offline tour

Use Node.js 24.12+ with native TypeScript support. No dependency installation, keys or network access are needed for this section. Run commands at the repository root.

```sh
node --version
npm run check
```

This runs the tests, generates the plan and rehearses 100 artificial outcomes. You can also use `node src/cli.ts plan` and `node src/cli.ts rehearse` independently. Open the generated files directly in a browser.

| File | Purpose |
| --- | --- |
| `runs/plan/review.html` | Search all 20 prompts. Expand answers, alternative formulations, near misses and checks with source references. |
| `runs/plan/manifest.json` | Review the exact goal strings, cutoff dates, server order, sample and bank digest. |
| `runs/synthetic/practice.html` | Try the offline grading UI on three fabricated answers. Save and resume a draft. |
| `runs/synthetic/index.html` | Inspect a fictional comparison and its five server pages. |
| `runs/synthetic/summary.json` | Inspect the machine-readable output. Provider IDs here are fixture slots. Never cite their values. |

The rehearsal injects judgment labels to test the math, failure handling and report generation. A human must verify real answers and citations. The grader does not infer truth from a link or from MCPJam's default judge score.

## Prepare the hosted project

1. Use a dedicated private MCPJam project. Configure exactly one fixed client, model and prompt, with no computer access or competing search. Use the connection commands below, then save five environments, each with just its assigned hosted HTTP server from [providers.json](../configs/providers.json). Keep each URL exactly as listed. Never embed a secret in a URL or local JSON file.
   - **Exa** uses the [hosted tools parameter](https://github.com/exa-labs/exa-mcp-server#readme) to expose `web_search_exa` and `web_fetch_exa`. With the API key, the unfiltered endpoint also offered delegated agent tools. Inspection requires the two selected tools.
   - **Firecrawl** and **Context.dev** offer search and scrape along with additional tools when authenticated. Review the full list from each server. Confirm that the client cannot use unrelated or write-capable tools before staging.
   - **Parallel** uses `https://mcp.parallel.ai/mcp?tools=web_search,web_fetch` and a bearer token. The [tools parameter](https://docs.parallel.ai/integrations/mcp/quickstart#tool-selection) limits discovery to search and page reading. Inspection rejects additional or missing tools and the [anonymous-only inputs](https://docs.parallel.ai/integrations/mcp/quickstart#web-search) `client_model` and `session_id`. Verify the actual account and tier separately.
   - **Perplexity** uses `https://api.perplexity.ai/mcp` and a bearer token. Allow [`perplexity_search` and `perplexity_context`](https://github.com/perplexityai/modelcontextprotocol#available-tools). The server also advertises `perplexity_ask`, `perplexity_reason` and `perplexity_research`. Verify that the hosted client cannot call those three before marking the tools reviewed. Do not hide advertised tools in the inventory to simulate a restriction.
2. Confirm that the client will only use search and page reading. Restrict any write, delegated research or unrelated tools in the hosted setup. Document the actual access tier, quota, client revision and model. Authenticate and verify all five endpoints before staging. Troubleshoot failures independently. A setup outage is not a scored task.
3. Keep a single runner and private working directory for each batch. Setup creates the config. If it is missing, initialize it once.

```sh
mkdir -p .local
cp -n configs/live.example.json .local/live.json
```

### Load credentials from Google Cloud

The live CLI uses [Secret Manager through gcloud](https://docs.cloud.google.com/sdk/gcloud/reference/secrets/versions/access). Give the signed-in account access to these six secrets. Keep values out of the checkout and shell commands. The runner ignores raw API key environment variables.

| Secret name | Destination |
| --- | --- |
| `MCPJAM_API_KEY` | [MCPJam API](https://docs.mcpjam.com/reference/api-keys) |
| `EXA_API_KEY` | [Exa](https://exa.ai/mcp) via `x-api-key` |
| `FIRECRAWL_API_KEY` | [Firecrawl](https://docs.firecrawl.dev/mcp-server) via bearer authorization |
| `PARALLEL_API_KEY` | [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart) via bearer authorization |
| `CONTEXT_DEV_API_KEY` | [Context.dev](https://docs.context.dev/authentication) via bearer authorization |
| `PERPLEXITY_API_KEY` | [Perplexity](https://github.com/perplexityai/modelcontextprotocol#remote-mcp-server) via bearer authorization |

Set `gcpProject` in the ignored `.local/live.json` to the Google Cloud project ID. For a temporary selection, use `MCPJAM_GCP_PROJECT`. The two must agree if both are set. `MCPJAM_GCP_SECRET` can override the platform secret **name**. The separate `projectId` field selects the private MCPJam project.

```sh
npm run doctor
node src/cli.ts check-keys
node src/cli.ts projects
# Set projectId in .local/live.json.
node src/cli.ts inventory
```

`check-keys` reads the six latest secret versions and prints only their names and version numbers. It makes no MCPJam or provider requests. It checks access and basic format. It cannot establish whether a provider accepts the credential, has credit or grants the intended access.

### Connect the five servers

**These commands write credentials to the private MCPJam project.** The hosted Swarm uses the saved servers. The runner sends a provider key to MCPJam only when creating or explicitly refreshing that connection. MCPJam keeps encrypted headers. Each command checks the saved server and lists its tools without running a task.

```sh
node src/cli.ts connect exa --create
node src/cli.ts connect firecrawl --create
node src/cli.ts connect parallel --create
node src/cli.ts connect context --create
node src/cli.ts connect perplexity --create
```

The CLI saves each connection’s Secret Manager version resource name, server ID and update timestamp in the private config. It never saves a key value there. `--create` leaves matching connections untouched and stops on ambiguity. An existing connection without version information needs an explicit refresh.

After rotating a provider key, finish any running batch first. Use `node src/cli.ts connect exa --refresh` with the relevant provider name. This replaces the provider authentication headers on the matching benchmark server. Recheck permissions, tools, tier and funding. Use a new batch and obtain fresh approval after any change to the staged setup.

`inspect`, `stage` and `launch` each fetch the current keys from Google Cloud. They compare the provider versions with the saved version references and check the server IDs and update times. A mismatch stops execution before starting sessions. MCPJam redacts stored headers, so the checks verify setup history and detect changes without reading the saved key values. Collection and inventory need only the platform key. Planning, rehearsal and local grading use no keys.

Finish the single-server environments, then fill `clientId`, `clientVersion`, `modelId`, each `environmentId` and tier in the local config. Run `node src/cli.ts inspect`.

Inspect resolves the saved environments and asks MCPJam to list each server's tools. This may contact providers. Review the returned inventory and put each complete name list in its `tools` array. Set `reviewedReadOnlyTools` to true only after validating the actual permissions. This flag records an operator check. It cannot restrict access by itself. Inspect again after editing. The fingerprint includes the settings, case bank, client configuration, environment revisions and schema digests. A missing or ambiguous mapping stops the run.

## Stage and launch a sample

Keep the default sample `hosted-01` for S02, M04 and P05 across five environments. Verify the organization budget, sponsorship and provider charges first. The template expects all five conversations per goal to be sponsored. Change this only to a verified, agreed count before staging. A funding mismatch can stop a batch partway through. Never start a new batch to retry those attempts.

```sh
node src/cli.ts stage --create
```

**Stage writes to MCPJam.** It creates three personas, one Swarm and the selected goals. It starts zero sessions. Save the returned fingerprint with the exact plan and code revision. Record written approval in `approvalReference` and its corresponding fingerprint in `approvedFingerprint` in the private configuration. The runner requires both for any live launch. Verify the authorization and budget yourself. The fields are operator attestations.

```sh
node src/cli.ts launch RUN-15-hosted-01
node src/cli.ts watch
```

Launch may incur charges. It starts one five-environment run per goal and records receipts under `runs/live/hosted-01/`. If a connection drops, preserve the entire directory. Check the cloud state and resume the same command with unchanged settings within MCPJam's idempotency window. If uncertain about an old request, reconcile its run ID first. Never run two launchers at once. `watch` polls every 30 seconds until no recorded run is active. `collect` does one pass. Stopping the watcher does not cancel sessions.

Review the sample for correct routing, model, tool exposure, funding, agent behavior, elapsed time, trace coverage and the usability of grading evidence. For a full evaluation, first obtain MCPJam's written approval of the roster, personas, prompts and scoring. Use a fresh batch ID such as `hosted-full-01`, scope `full`, maxSessions 100 and new approval fields. Repeat inspection and staging. The matching launch phrase is `RUN-100-hosted-full-01`. Keep the sample out of the full 100 sessions. Use a fresh batch for each additional client or model.

## From transcripts to a comparison

Use the same private config and the terminal batch. Inspect the outcome and session files first. Check missing, shortened and canceled records. If needed, obtain a [full session export](https://docs.mcpjam.com/api-reference/chat-sessions/request-a-session-export) from MCPJam. Treat its signed URLs as private. Concatenate the downloaded parts in index order. Before preparing grades, load matching shortened sessions with `node src/cli.ts restore .local/export.jsonl`. The importer accepts sessionId, chatSessionId or session.id with messages containing role and content or parts. It rejects ambiguous records. Check the export format against the live account. Leave unresolved sessions ungraded.

```sh
node src/cli.ts prepare
# Open runs/live/hosted-01/grade.html. Save the finished JSON to .local/reviews.json.
node src/cli.ts score .local/reviews.json
```

1. Keep `private-map.json` and `accounting.json` away from reviewers. The local HTML contains sensitive evidence. Check the masking before distributing internally. Export a draft before closing the tab. Imports must match the same packet.
2. Grade each check using the source passage and transcript. See [method.md](method.md) for denominators, abstentions, missing evidence and manual pair preferences. Document source dates and retain the evidence used to resolve disputes.
3. In the batch's `accounting.json` fill known model and service costs in USD, time to first successful tool result in milliseconds, and tool errors when available. Add a `basis` for every manual change. Null means unknown. Preserve the original billing records. Clock time includes gaps between recorded turns.
4. Review `report/index.html`, five provider pages, `report/summary.json` and `report/preference-template.json`. A partial report is for diagnosis. Replaying the same reviews requires no API key. Archive all batch inputs before replacing a packet or rerunning collection. A later live attempt may see a different web.

## Reproduction and privacy

Keep the cases, exports, logs, receipts, mappings, evidence and generated HTML private. Automatic scrubbing and provider masking are best efforts. Inspect any handoff by hand. Git ignores the private bank and local outputs by default. Keep the handoff file outside the checkout. Share private material only through an authorized private channel. A public checkout is sufficient to reproduce the practice tests. A live operator also needs the handoff. Do not commit secrets, full transcripts or test answers.

The optional contract check uses Node, Python 3.10+ and Python's `jsonschema` package 4.18+. Download the [OpenAPI document](https://docs.mcpjam.com/reference/openapi.json) separately and run `python3 tests/contract.py .local/openapi.json`. It serializes a mock full batch without network access and checks requests against the supplied specification. See the [MCPJam public API](https://docs.mcpjam.com/reference/public-api) for deployment changes. The hosted preview can change independently of this code.
