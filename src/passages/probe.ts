// Optional acquisition check, separate from every assignment and never shown to a model.
import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { Budget, money } from "../budget.ts";
import { digest, ensure, record, save } from "../core.ts";
import { secret } from "../credentials.ts";
import { isLabel } from "../local.ts";
import { Gateway, exaBackend } from "../live/gateway.ts";
import { archivePages, urls } from "./sources.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    label: { type: "string", default: "page-check" },
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
  },
});
async function main() {
  const { label } = values;
  const pages = Object.values(urls);
  const cap = pages.length * 1_000_000;
  console.log(pages.length + " official pages, ceiling " + money(cap));
  ensure(
    isLabel(label) && positionals.length === 1 && ["plan", "run"].includes(positionals[0]),
    "Use plan or run with a new --label",
  );
  if (positionals[0] === "plan") return;
  const key = await secret("EXA_API_KEY", values["gcp-project"], values["secret-version"]);
  const dir = "runs/" + label;
  const budget = new Budget("runs", label, cap);
  try {
    mkdirSync(dir, { mode: 0o700 });
    const g = new Gateway(exaBackend(key, archivePages), budget, archivePages);
    for (let n = 0; n < pages.length; n += 3) {
      const { response } = await g.post("/contents", {
        urls: pages.slice(n, n + 3),
        text: { maxCharacters: 16000 },
      });
      ensure(!g.fatal && record(response) && Array.isArray(response.results), "Exa source check failed");
      ensure(!JSON.stringify(response).includes(key), "Credential reflected");
      save(dir + "/" + n + ".json", response);
      for (const x of response.results)
        console.log(x.url, typeof x.text === "string" ? x.text.length : 0);
    }
    const results = g.exchanges.map(({ body, response, basis, cost, status }) => ({
      body,
      hash: digest(response),
      basis,
      cost,
      status,
    }));
    save(dir + "/probe.json", { date: new Date().toISOString(), label, results, charge: budget.total });
  } finally {
    budget.close();
    console.log("Source check cost " + money(budget.total));
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
