import { GoogleAuth } from "google-auth-library";

// Only the runner has credentials. Neither child processes nor traces receive the
// environment or request headers. Google error objects may carry headers.
export type Secret =
  | "OPENAI_API_KEY"
  | "EXA_API_KEY"
  | "FIRECRAWL_API_KEY"
  | "TAVILY_API_KEY"
  | "PERPLEXITY_API_KEY";

export async function secret(name: Secret, project?: string, version = "1"): Promise<string> {
  if (!project) {
    const key = process.env[name]?.trim();
    if (!key)
      throw new Error(`Missing ${name}. Supply a local environment value or select a GCP project.`);
    return key;
  }
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) || !/^[1-9]\d*$/.test(version)) {
    throw new Error("Invalid project ID or secret version");
  }
  try {
    const auth = new GoogleAuth({
      projectId: project,
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });
    const client = await auth.getClient();
    const url = `https://secretmanager.googleapis.com/v1/projects/${project}/secrets/${name}/versions/${version}:access`;
    const { data } = await client.request<{ payload: { data: string } }>({
      url,
      headers: { "x-goog-user-project": project },
      timeout: 15_000,
      retry: false,
    });
    const key = Buffer.from(data.payload.data, "base64").toString("utf8").trim();
    if (!key || /\s/.test(key)) throw new Error();
    return key;
  } catch {
    throw new Error(
      `Could not load ${name} from Secret Manager (version ${version}). Check ADC and secret access.`,
    );
  }
}

export async function availableModels(apiKey: string): Promise<string[]> {
  const response = await fetch("https://api.openai.com/v1/models", {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(20_000),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`OpenAI model discovery HTTP ${response.status}`);
  const body = (await response.json()) as { data: { id: string }[] };
  return body.data.map((model) => model.id);
}
