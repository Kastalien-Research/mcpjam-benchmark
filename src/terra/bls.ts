import { page } from "../passages/sources.ts";

// This exact alternate rendering was checked against the August archive.
// Do not strip query strings generally, or expand network permissions.
export function authority(raw: string, review: boolean) {
  if (review && raw === "https://www.bls.gov/news.release/archives/empsit_09052025.htm?embed=true")
    return page(raw.slice(0, raw.indexOf("?")));
  return page(raw);
}

const caption = "Summary table A. Household data, seasonally adjusted [Numbers in thousands]";
const december = {
  columns: [
    "Category",
    "Dec. 2024",
    "Oct. 2025",
    "Nov. 2025",
    "Dec. 2025",
    "Change from: Nov. 2025- Dec. 2025",
  ],
  values: ["Unemployment rate", "4.1", "-", "4.5", "4.4", "-0.1"],
};
const cells = (s: string) =>
  s.startsWith("|") && s.endsWith("|")
    ? s
        .slice(1, -1)
        .split("|")
        .map((t) => t.trim())
    : [];
const equal = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

// Require the caption, ordered time columns and complete rate row in ONE
// selected field. A dash is never evidence of the reason for missing data.
export function tableA(s: string) {
  const lines = s.split("\n").map((l) => l.trim());
  const start = lines.findIndex((l) => l.endsWith(caption));
  if (start < 0) return;
  let header = "",
    row = "";
  for (const line of lines.slice(start + 1)) {
    if (line.includes("Summary table ") || line.includes("Table A-")) break;
    const values = cells(line);
    if (values[0] === "Category") {
      if (header || !equal(values, december.columns)) break;
      header = line;
    }
    if (header && values[0] === "Unemployment rate") {
      if (!equal(values, december.values)) return;
      row = line;
      break;
    }
  }
  if (header && row) return [lines[start].slice(-caption.length), header, row].join("\n");
}
