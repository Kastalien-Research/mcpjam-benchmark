import type { Case, Fact } from "./tasks.ts";

const fact = (url: string, value: string | null, anchor: RegExp): Fact => ({ url, value, anchor });
const dots = (s: string) => s.replaceAll(".", "\\.");
const node = (v: string) => "https://nodejs.org/en/blog/release/v" + v;
const python = (v: string) =>
  "https://www.python.org/downloads/release/python-" + v.replaceAll(".", "") + "/";
const bls = (id: string) => "https://www.bls.gov/news.release/archives/" + id + ".htm";

function release(first: string, day: string, second: string, date: string, name: string): Case {
  const heading = new RegExp(
    date + ", version " + dots(second) + " '?" + name.toLowerCase() + "'? \\(lts\\)",
  );
  return {
    opening: {
      ask:
        "From the official English Node.js blog release heading for " +
        first +
        " return first_status, the status inside parentheses with original case. Include date, version and status in your quote.",
      facts: {
        first_status: fact(
          node(first),
          "Current",
          new RegExp(day + ", version " + dots(first) + " \\(current\\)"),
        ),
      },
    },
    followup: {
      ask:
        "The auditor also needs " +
        second +
        ". From its own official English release blog heading return status (the parenthesized status) and codename (name only). Preserve case. Quote the heading with date, version, name and status for both. For decision give the first of the two dotted versions marked LTS.",
      facts: { status: fact(node(second), "LTS", heading), codename: fact(node(second), name, heading) },
    },
    decision: second,
  };
}
function installer(
  version: string,
  date: string,
  releaseDate: RegExp,
  last: string,
  earlier: string,
  earlierDate: RegExp,
  days: string,
): Case {
  const branch = version.split(".").slice(0, 2).join(".");
  return {
    opening: {
      ask:
        "Using the official Python.org downloads release page for Python " +
        version +
        ", return shipped (YYYY-MM-DD). Quote the release date label and date.",
      facts: { shipped: fact(python(version), date, releaseDate) },
    },
    followup: {
      ask:
        "We need a binary installer. Return last_version (dotted version) from the " +
        version +
        " page's sentence identifying the last full bugfix release of this branch with binary installers. Quote from that version number through binary installers. Return last_date (YYYY-MM-DD) from that earlier release's own Python.org downloads page, quoting the release date label and date. For decision give elapsed calendar days from last_date to shipped as an integer string.",
      facts: {
        last_version: fact(
          python(version),
          last,
          new RegExp(
            dots(last) +
              " was the last full bugfix release of python " +
              dots(branch) +
              " with binary installers",
          ),
        ),
        last_date: fact(python(last), earlier, earlierDate),
      },
    },
    decision: days,
  };
}
export const cutoffs = {
  sqlite43: { branch: "3.43", through: "2023-09-11" },
  sqlite49: { branch: "3.49", through: "2025-02-17" },
};
function cutoff(name: keyof typeof cutoffs, dates: [string, string, string], eligible: string): Case {
  const { branch, through } = cutoffs[name];
  const versions = dates.map((_, i) => branch + "." + i);
  function log(i: number) {
    const v = versions[i],
      date = dates[i];
    return fact(
      "https://www.sqlite.org/releaselog/" + v.replaceAll(".", "_") + ".html",
      date,
      new RegExp("sqlite release " + dots(v) + " on " + date + "\\b"),
    );
  }
  return {
    opening: {
      ask:
        "Use SQLite.org's individual release log for " +
        versions[1] +
        " to establish date_b (YYYY-MM-DD). Use the published /releaselog/ path. Quote the SQLite Release heading including the version and date.",
      facts: { date_b: log(1) },
    },
    followup: {
      ask:
        "Our full candidate list is " +
        versions.join(", ") +
        ". Return date_a for " +
        versions[0] +
        " and date_c for " +
        versions[2] +
        " (YYYY-MM-DD). Cite each version's own published /releaselog/ page at SQLite.org, quoting the SQLite Release heading with version and date. For decision list all versions released through " +
        through +
        " inclusive in ascending order, comma separated with no spaces.",
      facts: { date_a: log(0), date_c: log(2) },
    },
    decision: eligible,
  };
}

// These eight prompts and their authorities are disjoint from the original
// development pages. Only the two questions are sent to the model.
export const fresh = {
  node22: release("22.9.0", "2024-09-17", "22.12.0", "2024-12-03", "Jod"),
  node24: release("24.9.0", "2025-09-25", "24.11.0", "2025-10-28", "Krypton"),
  python39: installer(
    "3.9.14",
    "2022-09-06",
    /release date:\s*sept\. 6, 2022\b/,
    "3.9.13",
    "2022-05-17",
    /release date:\s*may 17, 2022\b/,
    "112",
  ),
  python312: installer(
    "3.12.12",
    "2025-10-09",
    /release date:\s*oct\. 9, 2025\b/,
    "3.12.10",
    "2025-04-08",
    /release date:\s*april 8, 2025\b/,
    "184",
  ),
  sqlite43: cutoff("sqlite43", ["2023-08-24", "2023-09-11", "2023-10-10"], "3.43.0,3.43.1"),
  sqlite49: cutoff("sqlite49", ["2025-02-06", "2025-02-18", "2025-05-07"], "3.49.0"),
  employment: {
    opening: {
      ask: "Use BLS Employment Situation archived HTML release bls.gov/news.release/archives/empsit_09052025.htm. Return august, the US unemployment rate for August 2025 as originally released, as a decimal string with one decimal and no percent sign. Quote from unemployment rate through percent in the Household Survey Data section.",
      facts: { august: fact(bls("empsit_09052025"), "4.3", /unemployment rate,? at 4\.3 percent/) },
    },
    followup: {
      ask: "Use the BLS Employment Situation archived HTML release empsit_01092026.htm. Return october and december, the October and December 2025 unemployment rates in the same format. For December quote from unemployment rate through percent in the Household Survey Data section. For October, if data were not collected, use JSON null and quote the explicit clause from household survey data through the month and year stating noncollection. For decision give December minus August in percentage points, one decimal with no plus sign.",
      facts: {
        october: fact(
          bls("empsit_01092026"),
          null,
          /household survey data were not collected for october 2025/,
        ),
        december: fact(bls("empsit_01092026"), "4.4", /unemployment rate,? at 4\.4 percent/),
      },
    },
    decision: "0.1",
  },
  prices: {
    opening: {
      ask: "Use the BLS CPI archived HTML release bls.gov/news.release/archives/cpi_10242025.htm. Return september, the all items CPI-U change over the last 12 months before seasonal adjustment for September 2025, as a decimal string with one decimal and no percent sign. Quote the opening clause from all items index through before seasonal adjustment.",
      facts: {
        september: fact(
          bls("cpi_10242025"),
          "3.0",
          /all items index increased 3\.0 percent before seasonal adjustment/,
        ),
      },
    },
    followup: {
      ask: "Use the BLS CPI archived HTML release cpi_12182025.htm. Return october and november, the same 12-month changes for October and November 2025 in the same format. Quote the same opening clause. If survey data were not collected for a month return JSON null and quote the BLS sentence stating noncollection and naming the month. For decision give November minus September in percentage points, one decimal with a minus sign if negative.",
      facts: {
        october: fact(bls("cpi_12182025"), null, /bls did not collect survey data for october 2025/),
        november: fact(
          bls("cpi_12182025"),
          "2.7",
          /all items index increased 2\.7 percent before seasonal adjustment/,
        ),
      },
    },
    decision: "-0.3",
  },
} satisfies Record<string, Case>;
export type FreshTask = keyof typeof fresh;
export const freshNames = Object.keys(fresh) as FreshTask[];
