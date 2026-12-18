import { ensure, read } from "../core.ts";
import { secret } from "../credentials.ts";
import { execute, stop } from "../passages/driver.ts";
import { SearchMeter, upstream } from "./meter.ts";
import { config, type Provider } from "./providers.ts";
import { experiment, paired } from "./study.ts";

execute({
  ...experiment,
  seed: "matched-search-1",
  async prepare(jobs, project, pin) {
    const keys = new Map<Provider, string>();
    for (const name of new Set(jobs.map((j) => paired(j).provider))) {
      const c = config[name];
      ensure(
        read<{ version: string }>("node_modules/" + c.packageName + "/package.json").version ===
          c.version,
        "Package version mismatch",
      );
      keys.set(name, await secret(c.key, project, pin));
    }
    return {
      keys: [...keys.values()],
      connect(job, budget) {
        const p = paired(job).provider;
        return new SearchMeter(p, upstream(p, keys.get(p)!), budget);
      },
    };
  },
}).catch(stop);
