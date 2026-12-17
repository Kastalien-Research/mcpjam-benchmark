import type { PagePolicy } from "../live/gateway.ts";
// Eligible archives. The indexer never sees the task-specific list of answers.
const prefix = {
  "python.org": "/downloads/release/",
  "nodejs.org": "/en/blog/release/",
  "sqlite.org": "/releaselog/",
  "bea.gov": "/news/",
  "bls.gov": "/news.release/archives/",
  "federalreserve.gov": "/newsevents/pressreleases/",
};
const host = (u: URL) => u.hostname.replace(/^www\./, "");
export const archivePages: PagePolicy = (u) => {
  const h = host(u);
  return Object.hasOwn(prefix, h) && u.pathname.startsWith(prefix[h as keyof typeof prefix]);
};
export function page(raw: unknown) {
  if (typeof raw !== "string") return "";
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port || u.search || !archivePages(u))
      return "";
    return host(u) + u.pathname.replace(/\/$/, "");
  } catch {
    return "";
  }
}
export const urls = {
  py4: "https://www.python.org/downloads/release/python-3134/",
  py5: "https://www.python.org/downloads/release/python-3135/",
  py10: "https://www.python.org/downloads/release/python-31018/",
  py11: "https://www.python.org/downloads/release/python-31113/",
  node10: "https://nodejs.org/en/blog/release/v22.10.0",
  node11: "https://nodejs.org/en/blog/release/v22.11.0",
  sql0: "https://www.sqlite.org/releaselog/3_46_0.html",
  sql1: "https://www.sqlite.org/releaselog/3_46_1.html",
  sql2: "https://www.sqlite.org/releaselog/3_47_0.html",
  sep: "https://www.federalreserve.gov/newsevents/pressreleases/monetary20240918a.htm",
  nov: "https://www.federalreserve.gov/newsevents/pressreleases/monetary20241107a.htm",
  first: "https://www.bea.gov/news/2025/gross-domestic-product-1st-quarter-2025-advance-estimate",
  second:
    "https://www.bea.gov/news/2025/gross-domestic-product-second-estimate-corporate-profits-preliminary-estimate-1st-quarter",
  third:
    "https://www.bea.gov/news/2025/gross-domestic-product-1st-quarter-2025-third-estimate-gdp-industry-and-corporate-profits",
  june: "https://www.bls.gov/news.release/archives/empsit_07032025.htm",
  july: "https://www.bls.gov/news.release/archives/empsit_08012025.htm",
  before: "https://www.bls.gov/news.release/archives/empsit_11202025.htm",
  after: "https://www.bls.gov/news.release/archives/empsit_12162025.htm",
};
