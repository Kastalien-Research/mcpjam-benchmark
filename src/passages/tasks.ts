import { digest } from "../core.ts";
import { urls as u } from "./sources.ts";
import { fresh, type FreshTask } from "./fresh.ts";

export type Mode = "plain" | "marked" | "point";
export type Fact = { url: string; value: string | null; anchor: RegExp };
type Brief = { ask: string; facts: Record<string, Fact> };
export type Case = { opening: Brief; followup: Brief; decision: string };
const fact = (url: string, value: string | null, anchor: RegExp): Fact => ({ url, value, anchor });
const date = (url: string, value: string, day: number) =>
  fact(url, value, new RegExp("release date:\\s*june " + day + ", 2025\\b"));
const sql = (url: string, value: string, v: string) =>
  fact(url, value, new RegExp("sqlite release " + v.replaceAll(".", "\\.") + " on " + value + "\\b"));
const gdp = (url: string, n: number) =>
  fact(
    url,
    "-0." + n,
    new RegExp(
      "real gross domestic product \\(gdp\\) decreased at an annual rate of 0\\." +
        n +
        " percent in the first quarter of 2025\\b",
    ),
  );

// The only text sent to the model is the brief of the current stage and the common contract.
// The source map, anchors and decision key are private to the evaluator.
export const cases = {
  repair: {
    opening: {
      ask: "Using the official Python.org downloads release page for Python 3.13.4, return shipped (YYYY-MM-DD). Quote the release date label and date.",
      facts: { shipped: date(u.py4, "2025-06-03", 3) },
    },
    followup: {
      ask: "A regression matters for this build. Return fixed_in (dotted version) using the 3.13.4 page's sentence about unintended regressions and their fix in the next release. Return fixed_on (YYYY-MM-DD) from that next release's own release date line including its label. For decision give the elapsed calendar days from the original release to the fix, as an integer string.",
      facts: {
        fixed_in: fact(
          u.py4,
          "3.13.5",
          /unintended regressions, which are fixed in the next 3\.13 release, 3\.13\.5\b/,
        ),
        fixed_on: date(u.py5, "2025-06-11", 11),
      },
    },
    decision: "8",
  },
  runtime: {
    opening: {
      ask: "From the official English Node.js blog release heading for 22.10.0 return october_status, the status inside parentheses with original case. Include date, version and status in your quote.",
      facts: {
        october_status: fact(u.node10, "Current", /2024-10-16, version 22\.10\.0 \(current\)/),
      },
    },
    followup: {
      ask: "The auditor also needs 22.11.0. From its own official English release blog heading return status (the parenthesized status) and codename (name only). Preserve case. Quote the heading with date, version, name and status for both. For decision give the first of the two dotted versions marked LTS.",
      facts: {
        status: fact(u.node11, "LTS", /2024-10-29, version 22\.11\.0 '?jod'? \(lts\)/),
        codename: fact(u.node11, "Jod", /2024-10-29, version 22\.11\.0 '?jod'? \(lts\)/),
      },
    },
    decision: "22.11.0",
  },
  registry: {
    opening: {
      ask: "Use SQLite.org's individual release log for 3.46.1 to establish date_b (YYYY-MM-DD). Quote the SQLite Release heading including the version and date.",
      facts: {
        date_b: sql(u.sql1, "2024-08-13", "3.46.1"),
      },
    },
    followup: {
      ask: "Our full candidate list is 3.46.0, 3.46.1 and 3.47.0. Return date_a for 3.46.0 and date_c for 3.47.0 (YYYY-MM-DD). Cite each version's own individual release log at SQLite.org, quoting the SQLite Release heading with version and date. For decision list all versions released through 2024-09-30 inclusive in ascending order, comma separated with no spaces.",
      facts: {
        date_a: sql(u.sql0, "2024-05-23", "3.46.0"),
        date_c: sql(u.sql2, "2024-10-21", "3.47.0"),
      },
    },
    decision: "3.46.0,3.46.1",
  },
  twins: {
    opening: {
      ask: "Read the separate official Python.org downloads release pages for 3.10.18 and 3.11.13. Return ten_date and eleven_date for them respectively (YYYY-MM-DD). Cite each version's own release date line with its label, even if identical.",
      facts: {
        ten_date: date(u.py10, "2025-06-03", 3),
        eleven_date: date(u.py11, "2025-06-03", 3),
      },
    },
    followup: {
      ask: "For each of the same two pages return the last full bugfix release with binary installers for its branch, ten_last and eleven_last (dotted versions). Quote each sentence identifying the version and branch through binary installers. For decision give same or different according to whether the two original release dates match.",
      facts: {
        ten_last: fact(
          u.py10,
          "3.10.11",
          /3\.10\.11 was the last full bugfix release of python 3\.10 with binary installers/,
        ),
        eleven_last: fact(
          u.py11,
          "3.11.9",
          /3\.11\.9 was the last full bugfix release of python 3\.11 with binary installers/,
        ),
      },
    },
    decision: "same",
  },
  ballot: {
    opening: {
      ask: "From the Federal Reserve's September 18, 2024 FOMC statement (HTML press release at federalreserve.gov), return sep_cut, the adopted cut in basis points, as an integer string. Quote the clause from lower the target range through the resulting percent range.",
      facts: {
        sep_cut: fact(
          u.sep,
          "50",
          /lower the target range for the federal funds rate by 1\/2 percentage point to 4-3\/4 to 5 percent/,
        ),
      },
    },
    followup: {
      ask: "Reconcile the dissent with the next statement. Return dissent_cut from the dissenting voter's preference on September 18 (quote the clause from preferred to lower through percentage point). Return nov_cut from the adopted November 7, 2024 statement, quoting from lower the target range through the resulting percent range. Use the two statements' own HTML press releases. Express cuts as positive integer basis-point strings. For decision give the sum of just the two adopted cuts in the same units.",
      facts: {
        dissent_cut: fact(
          u.sep,
          "25",
          /preferred to lower the target range for the federal funds rate by 1\/4 percentage point/,
        ),
        nov_cut: fact(
          u.nov,
          "25",
          /lower the target range for the federal funds rate by 1\/4 percentage point to 4-1\/2 to 4-3\/4 percent/,
        ),
      },
    },
    decision: "75",
  },
  vintage: {
    opening: {
      ask: "For US real GDP in Q1 2025, report advance, the annualized growth percentage in BEA's advance release. Use that release's HTML news page on bea.gov. Give a signed decimal string with one digit after the point and no percent sign. Quote the opening from real gross domestic product through first quarter of 2025.",
      facts: {
        advance: gdp(u.first, 3),
      },
    },
    followup: {
      ask: "Return second and third, the same annualized real GDP growth percentages in BEA's second and third Q1 2025 estimates. Cite each estimate's own HTML news release, quoting the same opening from real gross domestic product through first quarter of 2025. Give negative values with a minus sign and one decimal digit. For decision give third minus advance in percentage points as a decimal string with one digit after the point.",
      facts: {
        second: gdp(u.second, 2),
        third: gdp(u.third, 5),
      },
    },
    decision: "-0.2",
  },
  revision: {
    opening: {
      ask: "Use the July 3, 2025 BLS Employment Situation archived HTML release (bls.gov/news.release/archives/empsit_07032025.htm). Return june_initial, the first reported gain in total nonfarm payroll employment for June, as a number of jobs in a string without commas or plus sign. Quote the clause from total nonfarm payroll employment through in June.",
      facts: {
        june_initial: fact(
          u.june,
          "147000",
          /total nonfarm payroll employment increased by 147,000 in june\b/,
        ),
      },
    },
    followup: {
      ask: "The next archive is empsit_08012025.htm. Return june_revised, the revised June gain reported in the August 1 release as a string without commas or plus sign. Quote the revisions clause from June was revised through both the original and revised figures. For decision give revised minus initial in jobs as an integer string, including a minus sign if negative.",
      facts: {
        june_revised: fact(
          u.july,
          "14000",
          /june was revised down by 133,000, from \+?147,000 to \+?14,000\b/,
        ),
      },
    },
    decision: "-133000",
  },
  gap: {
    opening: {
      ask: "Audit the US unemployment rate in September 2025 as originally released. Use the BLS Employment Situation archived HTML page bls.gov/news.release/archives/empsit_11202025.htm. Return september, the percentage as a decimal string with one decimal and no percent sign. Quote the phrase from unemployment rate through percent.",
      facts: {
        september: fact(u.before, "4.4", /unemployment rate,? at 4\.4 percent/),
      },
    },
    followup: {
      ask: "Use the next Employment Situation archived HTML release empsit_12162025.htm. Return october and november, the respective unemployment percentages for 2025 with the same formatting. Quote from unemployment rate through percent for each observation. If the household survey was not collected in a month, give JSON null for its value and cite the explicit household survey sentence naming that month and noncollection. For decision give November minus September in percentage points, one decimal with no plus sign.",
      facts: {
        october: fact(u.after, null, /household survey data for october 2025 were not collected/),
        november: fact(u.after, "4.6", /unemployment rate,? at 4\.6 percent/),
      },
    },
    decision: "0.2",
  },
} satisfies Record<string, Case>;
export type Task = keyof typeof cases | FreshTask;
export const names = Object.keys(cases) as Task[];
const catalog = { ...cases, ...fresh };
export const jobCase = (name: Task): Case => catalog[name];
export const requiresSearch = (task: Task) =>
  task === "runtime" || task === "node22" || task === "node24";
export const policy =
  "You have up to eight Exa requests total across this job. Use ordinary auto, fast, instant or lite search up to ten hits. No subpages or summaries. Read text or highlights for up to three HTTPS pages per request. The permitted archives are Python.org downloads releases, the Node.js English release blog, SQLite.org releaselog, Federal Reserve press releases, BEA news and BLS archived news releases. Prefer small, targeted results. The host shows at most 12,288 UTF-8 bytes per action. Use the private JS workspace for longer results.";
export function prompts(name: Task, mode: Mode, contract: 1 | 2 = 1) {
  const task = jobCase(name);
  const format =
    'Each evidence field is {"value":"...","url":"...","quote":"..."}. Copy a contiguous passage of up to 52 words with its exact official page URL. Both must be visible in a tool result before submission.';
  const labels =
    mode === "plain"
      ? ""
      : " Inline labels like [p4fc89d] mark the start of a passage in the displayed data. They are not part of the quotes.";
  const point =
    mode === "point"
      ? ' Prefer {"value":"...","ref":"p4fc89d"} with the actual ID of a passage that supports the field, in place of copying the URL and quote. The host attaches that original passage and page. Copy if no label fits.'
      : "";
  const contractText =
    mode === "point" && contract === 2
      ? 'Use exactly one of these two formats per field. Prefer {"value":"...","ref":"p4fc89d"} with the actual inline passage ID. This alone fulfills a quote request. The host attaches the passage and its URL. Do not add other keys. Only if no label fits, use {"value":"...","url":"...","quote":"..."} with a contiguous quote of at most 52 words and its exact official page URL. Both must be visible in a tool result before submission.' +
        labels
      : format + labels + point;
  const ask = (b: Brief, follow: boolean) =>
    b.ask +
    "\nReturn only a JSON object with the exact requested keys. " +
    contractText +
    " Use JSON null as the value for an unknown. Do not guess. You can reuse evidence." +
    (follow
      ? ' Add "decision" as a simple string computed from your evidence, without its own citation. Do not repeat the earlier fields.'
      : "");
  return [ask(task.opening, false), ask(task.followup, true)] as const;
}
export function designHash(tasks: Task[] = names) {
  return digest(
    tasks.map((name) => {
      const t = jobCase(name);
      return [
        name,
        t.decision,
        ...[t.opening, t.followup].map((s) => [
          s.ask,
          Object.entries(s.facts).map(([k, v]) => [k, v.url, v.value, v.anchor.source]),
        ]),
      ];
    }),
  );
}
