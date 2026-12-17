// Public source and grading rules frozen before the paired Exa runs.
export const node = "https://nodejs.org/en/blog/release/v24.11.0";
export const python = "https://www.python.org/downloads/release/python-31211/";
export const installers = "https://www.python.org/downloads/release/python-31210/";
type Rule = { value: string; url: string; required: RegExp };
export type Stage = { question: string; rules: Record<string, Rule> };
const heading = /2025-10-28,\s*version 24\.11\.0 '?krypton'? \(lts\)/;
export const tasks: Record<"node" | "python", Stage[]> = {
  node: [
    {
      question:
        "I am filling in a release matrix. On the official English Node.js release blog at nodejs.org, find the release heading for version 24.11.0. Return release_date (YYYY-MM-DD) and codename (name only, original case). For each field quote the heading from the date through the LTS marker, including the version and name.",
      rules: {
        release_date: { value: "2025-10-28", url: node, required: heading },
        codename: { value: "Krypton", url: node, required: heading },
      },
    },
  ],
  python: [
    {
      question:
        "For a build log, find the release date of CPython 3.12.11 using that version's official release page in the downloads section of python.org. Return release_date (YYYY-MM-DD). Quote its release date line, including the label and the date.",
      rules: {
        release_date: { value: "2025-06-03", url: python, required: /release date\s*:\s*june 3, 2025/ },
      },
    },
    {
      question:
        "The build needs a binary installer. From the installer notice on that same 3.12.11 release page, identify the last full Python 3.12 bugfix release with binary installers. Return installer_version (dotted version only), quoting the full sentence that establishes this. Also return installer_date (YYYY-MM-DD), quoting the release date line with its label on that earlier version's official downloads release page.",
      rules: {
        installer_version: {
          value: "3.12.10",
          url: python,
          required:
            /python 3\.12\.10 was the last full bugfix release of python 3\.12 with binary installers\b/,
        },
        installer_date: {
          value: "2025-04-08",
          url: installers,
          required: /release date\s*:\s*april 8, 2025/,
        },
      },
    },
  ],
};
export type Task = keyof typeof tasks;
export type Channel = "api" | "mcp";
export type LiveCondition = { task: Task; channel: Channel; guide?: boolean };
export function prompt(stage: Stage) {
  return (
    stage.question +
    '\nSubmit one JSON object with exactly the requested fields. Each field must be {"value":"...","url":"...","quote":"..."}. Use null for an unknown value. No Markdown outside the JSON. For every claim supply a short contiguous verbatim passage (at most 24 words) from the specified page and its exact official URL. Both must be visible together in a tool result before submission. You may reuse a passage. Do not use a publication timestamp as page text.'
  );
}

export const policy =
  "You have at most eight Exa requests across this task. Search only with auto, lite, fast or instant, 1–10 results, no summaries or subpages. Read text or highlights from up to three HTTPS pages per request on nodejs.org or python.org (including www.python.org). Each tool displays up to 12,288 UTF-8 bytes. Use the private JS workspace to inspect longer results. Tool calls share one task budget.";
