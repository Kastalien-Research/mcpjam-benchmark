import { secret } from "../credentials.ts";
import { exaBackend, Gateway } from "../live/gateway.ts";
import { design } from "./batch.ts";
import { execute, stop } from "./driver.ts";
import { archivePages } from "./sources.ts";

execute({
  design,
  seed: "source-v1",
  async prepare(_jobs, project, pin) {
    const key = await secret("EXA_API_KEY", project, pin);
    return {
      keys: [key],
      connect: (_, budget) => new Gateway(exaBackend(key, archivePages), budget, archivePages),
    };
  },
}).catch(stop);
