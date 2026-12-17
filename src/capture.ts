import { parseArgs } from "node:util";
import { mkdirSync } from "node:fs";
import { Budget, searchCap, money, spend, cumulativeCap } from "./budget.ts";
import { bytes, digest, ensure, save } from "./core.ts";
import { secret } from "./credentials.ts";
import { Gateway, exaBackend } from "./live/gateway.ts";
import { query, fixture, origin } from "./omission/capture.ts";
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
    label: { type: "string", default: "capture" },
  },
});
async function main() {
  const label = values.label;
  ensure(
    positionals.length === 1 &&
      ["run", "plan"].includes(positionals[0]) &&
      /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/.test(label),
    "Expected plan or run and valid label",
  );
  const prior = spend("runs");
  console.log(
    "One Exa capture, maximum " + money(searchCap) + ", cumulative before " + money(prior.total),
  );
  ensure(prior.total + searchCap <= cumulativeCap, "Insufficient budget");
  if (positionals[0] === "plan") return;
  const key = await secret("EXA_API_KEY", values["gcp-project"], values["secret-version"]);
  const b = new Budget("runs", label, searchCap);
  try {
    const dir = "runs/" + label;
    mkdirSync(dir, { mode: 0o700 });
    const gateway = new Gateway(exaBackend(key), b);
    const date = new Date().toISOString();
    const { response } = await gateway.post("/search", query);
    const capture = { date, origin, exchange: gateway.exchanges[0], hash: digest(response) };
    ensure(!JSON.stringify(capture).includes(key), "Credential leak prevented");
    save(dir + "/capture.json", capture);
    ensure(!gateway.fatal, gateway.fatal);
    const { full, compact, hash } = fixture(capture);
    console.log("Validated omitted detail and control. Bytes", bytes(full), bytes(compact), hash);
  } finally {
    b.close();
    console.log("Capture cost", money(b.total));
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
