import { PromptResult } from "@mcpjam/sdk";
import { actions, audit, submissions, usage, type Trace } from "./agent.ts";
import { ensure, type Verdict } from "./core.ts";
import { runnerVersion } from "./mcp.ts";

// Offline Inspector SDK export. Refuse to convert setup failures to task losses.
export function inspector(id: string, trace: Trace, verdict: Verdict) {
  ensure(trace.status !== "invalid", "Cannot export an invalid setup as a grade");
  const input = audit(trace);
  const prompt = trace.input
    .filter((t) => "role" in t && t.role === "user")
    .map((t) => ("content" in t ? t.content : ""))
    .join("\n");
  const messages: ConstructorParameters<typeof PromptResult>[0]["messages"] = [];
  const names = new Map<string, string>();
  for (const item of input) {
    if ("role" in item) messages.push({ role: item.role, content: item.content });
    else if (item.type === "function_call") {
      names.set(item.call_id, item.name);
      let args;
      try {
        args = JSON.parse(item.arguments);
      } catch {
        args = item.arguments;
      }
      messages.push({
        role: "assistant",
        content: [{ type: "tool-call", toolCallId: item.call_id, toolName: item.name, input: args }],
      });
    } else
      messages.push({
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: item.call_id,
            toolName: names.get(item.call_id)!,
            output: { type: "text", value: item.output },
          },
        ],
      });
  }
  const u = usage(trace.turns),
    calls = actions(trace);
  const result = new PromptResult({
    provider: "openai",
    model: trace.model,
    prompt,
    messages,
    recordedContext: {
      model: trace.model,
      engineVersion: runnerVersion,
      toolDefinitions: trace.tools,
      systemPrompt: trace.instructions,
    },
    text: submissions(trace).at(-1)?.text ?? "",
    toolCalls: calls.map((a) => ({ toolName: a.name, arguments: a.args })),
    usage: { inputTokens: u.input, outputTokens: u.output, totalTokens: u.input + u.output },
    latency: {
      e2eMs: trace.ms,
      llmMs: trace.turns.reduce((s, t) => s + t.ms, 0),
      mcpMs: calls.filter((c) => c.name !== "execute_js").reduce((s, c) => s + c.ms, 0),
    },
  }).toEvalResult({
    caseTitle: id,
    passed: verdict.pass,
    failOnToolError: false,
    metadata: { semantic: verdict.semantic, issues: verdict.issues, status: trace.status },
  });
  ensure(
    result.passed === verdict.pass &&
      result.tokens?.total === u.input + u.output &&
      result.actualToolCalls?.length === calls.length,
    "Inspector export mismatch",
  );
  return result;
}
