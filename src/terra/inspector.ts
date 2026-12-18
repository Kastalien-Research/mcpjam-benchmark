import { PromptResult } from "@mcpjam/sdk";
import { ensure, type Args } from "../core.ts";
import { runnerVersion } from "../mcp.ts";
import { present } from "./judge.ts";
import { request, unpack } from "./model.ts";
import { model, question } from "./protocol.ts";
import { audit, type Trace } from "./session.ts";

// Private export. Preserve the exact serialized tool inputs seen by Terra.
// Opaque reasoning is needed to replay a request, never to inspect a result.
export function inspect(trace: Trace) {
  const report = audit(trace);
  const { job, tools } = trace;
  const { session, provider, task, channel } = job;
  const prompts = [question(task, 0), question(task, 1)];
  const messages: ConstructorParameters<typeof PromptResult>[0]["messages"] = [
    { role: "user", content: prompts[0] },
  ];
  const toolCalls: { toolName: string; arguments: Args }[] = [];
  let text = "",
    stage = 0;
  for (const turn of trace.turns) {
    const { answer } = unpack(turn.reply.output);
    if (answer !== undefined) {
      text = answer;
      messages.push({ role: "assistant", content: answer });
      if (!stage++) messages.push({ role: "user", content: prompts[1] });
    } else {
      messages.push({
        role: "assistant",
        content: turn.actions.map((a) => ({
          type: "tool-call" as const,
          toolCallId: a.callId,
          toolName: a.name,
          input: a.args,
        })),
      });
      for (const a of turn.actions) {
        toolCalls.push({ toolName: a.name, arguments: a.args });
        const output = present(provider, channel, session, a).body;
        messages.push({
          role: "tool",
          content: [
            {
              type: "tool-result",
              toolCallId: a.callId,
              toolName: a.name,
              output: { type: "text", value: output },
            },
          ],
        });
      }
    }
  }
  const result = new PromptResult({
    provider: "openai",
    model,
    prompt: prompts.join("\n"),
    messages,
    text,
    toolCalls,
    recordedContext: {
      model,
      engineVersion: runnerVersion,
      toolDefinitions: tools,
      systemPrompt: request(provider, task, 0, tools, []).instructions,
    },
    usage: {
      inputTokens: report.input,
      outputTokens: report.output,
      totalTokens: report.input + report.output,
    },
    latency: {
      e2eMs: trace.ms,
      llmMs: trace.turns.reduce((sum, t) => sum + t.reply.ms, 0),
      mcpMs:
        channel === "mcp"
          ? trace.turns.reduce(
              (sum, t) =>
                sum + Math.max(0, ...t.actions.filter((a) => a.name !== "execute_js").map((a) => a.ms)),
              0,
            )
          : 0,
    },
  }).toEvalResult({
    caseTitle: session,
    passed: report.verdict.pass,
    failOnToolError: false,
    metadata: {
      ...job,
      protocol: trace.protocol,
      correct: report.verdict.correct,
      verified: report.verdict.verified,
      traceHash: report.traceHash,
    },
  });
  ensure(
    result.passed === report.verdict.pass &&
      result.actualToolCalls?.length === report.actions &&
      result.tokens?.total === report.input + report.output,
    "Inspector export mismatch",
  );
  return result;
}
