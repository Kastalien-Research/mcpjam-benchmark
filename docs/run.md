# Operator guide

[Benchmark overview](../README.md) · [Method](method.md) · [Endpoint checks](diagnostics.md)

Run commands at the repository root. Use a fresh checkout or a separate worktree to keep earlier experiments and local results intact. Node 24.12+ is required. The offline path has no package dependencies.

## Import the evaluation tasks

Run `npm run setup -- /path/to/MCPJam-Laptop.md` with the private handoff outside the checkout. Alternatively, pass `/path/to/MCPJam-Hosted.zip` from the first draft. The ZIP reader requires `unzip` and reads only the three JSON files under `hosted/cases/`. Run the current code from GitHub. For automation, `npm run setup -- -` accepts the handoff or its task array on standard input.

Setup verifies the reviewed digest of the tasks, roster and protocol. It writes `.local/bank.json` with owner-only permissions and initializes `.local/live.json` without overwriting existing settings. Repeating the same setup preserves local changes to the live config. Use a fresh checkout for a different bank. The handoff contains answers and grants no API access.

The same `hosted v1` handoff works with the revised roster. The digest for these 20 cases, the protocol and the five current endpoints is `efdc7b8019b5800da5a0e166a963374db1e17e985f947c49f6dc7f6fa0e90fc7`. Previous digests cover different rosters or endpoint settings. This revision restores provider-native research on Exa and Parallel and hides Context.dev feedback. The private tasks, deadlines and scoring rules are unchanged. For an existing checkout, preserve old batches and use a fresh batch ID. Match the environment keys in [the current template](../configs/live.example.json), recheck the saved URLs and tools, and clear previous approval fields. Never transfer a previous fingerprint or approval to the new plan.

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
   - **Exa** uses its [default authenticated endpoint](https://exa.ai/mcp). It includes search, page reading, starting an agent job and checking that job.
   - **Firecrawl** uses its [standard authenticated endpoint](https://docs.firecrawl.dev/mcp-server). Preserve its native research tools. Review the [full account exposure](diagnostics.md#authenticated-connections) before running.
   - **Parallel** uses the [tools parameter](https://docs.parallel.ai/integrations/mcp/quickstart#tool-selection) to keep search, fetch, research, decisions, specialized sources and image search. The seven-tool selection removes monitoring. Inspection also rejects the anonymous-only inputs `client_model` and `session_id`.
   - **Context.dev** uses `read_only=true` to omit [feedback](https://docs.context.dev/optimization/agent-feedback). This retains search, scrape, map and cited answers. Its usage tool still exposes account information.
   - **Perplexity** keeps [all five tools](https://github.com/perplexityai/modelcontextprotocol#available-tools), including ask, reason and research.
2. Allow the assistant to choose the method. Keep work specific to the current public task. Review the server descriptions and input schemas, including job costs, account access, browser actions and possible writes. Confirm the actual account tier, quota, client revision and model. Record residual risks with the plan. A setup outage is not a scored task.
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

For a prior two-tool setup, finish any running batch and change the saved server URLs to the exact [current values](../configs/providers.json) in the private project. Preserve the server IDs. Refresh the corresponding connections and review the new inventory. The runner refuses to send keys to an unexpected URL.

After rotating a provider key, finish any running batch first. Use `node src/cli.ts connect exa --refresh` with the relevant provider name. This replaces the provider authentication headers on the matching benchmark server. Recheck permissions, tools, tier and funding. Use a new batch and obtain fresh approval after any change to the staged setup.

`inspect`, `stage` and `launch` each fetch the current keys from Google Cloud. They compare the provider versions with the saved version references and check the server IDs and update times. A mismatch stops execution before starting sessions. MCPJam redacts stored headers, so the checks verify setup history and detect changes without reading the saved key values. Collection and inventory need only the platform key. Planning, rehearsal and local grading use no keys.

Finish the single-server environments, then fill `clientId`, `clientVersion`, `modelId`, each `environmentId` and tier in the local config. Run `node src/cli.ts inspect`.

Inspect resolves the saved environments and asks MCPJam to list each server's tools. This may contact providers. Record every returned name in its environment’s `tools` array, including app-only entries. The `toolHints` output summarizes provider annotations for review. Check the full capabilities and side effects against the intended use. After review, copy `reviewDigest` to `reviewedToolDigest` in the private config and remove any old `reviewedReadOnlyTools` flag. Verify `reviewMatches` on the next inspection. A changed client config, server revision or tool definition invalidates the review even when names stay the same. The digest records the reviewed inventory. It cannot block individual calls or authorize spending, sending feedback or changing a shared account. The fingerprint includes the settings, case bank, client configuration, environment revisions and schema digests. A missing or ambiguous mapping stops the run.

## Stage and launch a sample

By default `hosted-01` selects S02, M04 and P05 across five environments. To review one scenario at a time, set the following fields in `.local/live.json` before staging.

```json
{
  "batch": "sample-one",
  "scope": "sample",
  "sampleIds": ["S02"],
  "maxSessions": 5
}
```

Use a fresh batch name and clear both approval fields for each new selection. `sampleIds` must contain unique IDs from the three sample goals. Each selected goal uses the same five environments and original ordering. Set `maxSessions` to five times the number of selected goals. Omit `sampleIds` for the complete sample or the full evaluation. Keep the selection unchanged through collection, recovery and grading.

The commands below show the default batch. For the one-goal example, use `node src/cli.ts launch RUN-5-sample-one` at the launch step and `runs/live/sample-one/` for all local files. Verify the organization budget, sponsorship and provider charges first. The template expects all five conversations per goal to be sponsored. Change this only to a verified, agreed count before staging. A funding mismatch can stop a batch partway through. Never start a new batch to retry those attempts.

```sh
node src/cli.ts stage --create
```

**Stage writes to MCPJam.** It creates one Swarm, the selected goals and only their personas. It starts zero sessions. Save the returned fingerprint with the exact plan and code revision. Record the sample authorization and agreed budget in `approvalReference` and its corresponding fingerprint in `approvedFingerprint` in the private configuration. The runner requires both for any live launch. Confirm that the authorization covers the actual setup and any residual risks. The fields are operator attestations. Written MCPJam approval is required for the full evaluation.

```sh
node src/cli.ts launch RUN-15-hosted-01
node src/cli.ts watch
```

Launch may incur charges. It starts one five-environment run per goal and records receipts under `runs/live/hosted-01/`. If a connection drops, preserve the entire directory. Check the cloud state and resume the same command with unchanged settings within MCPJam's idempotency window. If uncertain about an old request, reconcile its run ID first. Never run two launchers at once. `watch` polls every 30 seconds while a recorded run is active or an automatic grade is queued or running. `collect` does one pass. Stopping the watcher does not cancel sessions.

Review the sample for correct routing, model, tool exposure, funding, agent behavior, elapsed time, trace coverage and the usability of grading evidence. For a full evaluation, first obtain MCPJam's written approval of the roster, personas, prompts and scoring. Remove `sampleIds` and use a fresh batch ID such as `hosted-full-01`, scope `full`, maxSessions 100 and new approval fields. Repeat inspection and staging. The matching launch phrase is `RUN-100-hosted-full-01`. Keep the sample out of the full 100 sessions. Use a fresh batch for each additional client or model.

## From transcripts to a comparison

Use the same private config and the terminal batch. Inspect the outcome and session files first. When a transcript lacks an environment, the runner matches its runtime session key to a unique run attempt and checks the environment target. The five environments can share a client. A client name or list position cannot establish the server. Each session’s `goalJudge` holds MCPJam’s automatic assessment when available. Read its status before the verdict and keep it separate from the independent grade. Check missing, shortened and canceled records. If needed, obtain a [full session export](https://docs.mcpjam.com/api-reference/chat-sessions/request-a-session-export) from MCPJam. Treat its signed URLs as private. Concatenate the downloaded parts in index order. Before preparing grades, load matching shortened sessions with `node src/cli.ts restore .local/export.jsonl`. The importer accepts sessionId, chatSessionId or session.id with messages containing role and content or parts. It rejects ambiguous records. For nested exports, check the completeness flag, session count, run and target fields. The review packet decodes attached JSON results locally and omits opaque binary attachments and reasoning parts. Check the export format against the live account. Leave unresolved sessions ungraded.

```sh
node src/cli.ts prepare
# Open runs/live/hosted-01/grade.html. Save the finished JSON to .local/reviews.json.
node src/cli.ts score .local/reviews.json
```

1. Keep `private-map.json` and `accounting.json` away from reviewers. The local HTML contains sensitive evidence. Check the masking before distributing internally. Export a draft before closing the tab. Imports must match the same packet.
2. Grade each check using the source passage and transcript. See [method.md](method.md) for denominators, abstentions, missing evidence and manual pair preferences. Document source dates and retain the evidence used to resolve disputes.
3. In the batch's `accounting.json` fill known model and service costs in USD, time to first successful tool result in milliseconds, and tool errors when available. Add a `basis` for every manual change. Null means unknown. Include billed research jobs and failed attempts, even if a job outlives the user session. Preserve the original billing records. Clock time includes gaps between recorded turns.
4. Review `report/index.html`, five provider pages, `report/summary.json` and `report/preference-template.json`. A partial report is for diagnosis. Replaying the same reviews requires no API key. Archive all batch inputs before replacing a packet or rerunning collection. A later live attempt may see a different web.

## Reproduction and privacy

Keep the cases, exports, logs, receipts, mappings, evidence and generated HTML private. Automatic scrubbing and provider masking are best efforts. Inspect any handoff by hand. Git ignores the private bank and local outputs by default. Keep the handoff file outside the checkout. Share private material only through an authorized private channel. A public checkout is sufficient to reproduce the practice tests. A live operator also needs the handoff. Do not commit secrets, full transcripts or test answers.

The optional contract check uses Node, Python 3.10+ and Python's `jsonschema` package 4.18+. Download the [OpenAPI document](https://docs.mcpjam.com/reference/openapi.json) separately and run `python3 tests/contract.py .local/openapi.json`. It serializes a mock full batch without network access and checks requests against the supplied specification. See the [MCPJam public API](https://docs.mcpjam.com/reference/public-api) for deployment changes. The hosted preview can change independently of this code.
