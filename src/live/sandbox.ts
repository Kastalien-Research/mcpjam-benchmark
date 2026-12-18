import { newAsyncContext } from "quickjs-emscripten";
import { bytes, now, record, stringParam, tool } from "../core.ts";
import type { Backend } from "./gateway.ts";

export const apiNotes = [
  "The raw Exa JSON API is available via synchronous post(path, body). It returns the parsed JSON body.",
  "POST /search needs query (string). Optional type auto (default), lite, fast or instant, numResults 1-10, includeDomains and excludeDomains (arrays), category, startPublishedDate, endPublishedDate, startCrawlDate, endCrawlDate, includeText, excludeText, additionalQueries, userLocation, moderation and contents.",
  "contents can include text, highlights and context (true or {maxCharacters:number}), maxAgeHours and livecrawlTimeout. Use auto for the full options.",
  'Example: return post("/search",{query:"a topic",numResults:3,contents:{highlights:true}}).results',
  'POST /contents takes urls (array of up to 3 URLs), text and/or highlights. Example: return post("/contents",{urls:["https://example.com/"],text:{maxCharacters:3000}}).results',
  "results[] can include url, title, publishedDate, text and highlights (strings in an array). Return the URL and relevant source passage together to make them visible for citations.",
].join("\n");

export const compute = (direct: boolean, guide = false, notes = apiNotes) =>
  tool(
    "execute_js",
    (direct && guide
      ? 'In this private QuickJS workspace obtain actual Exa evidence with return post("/search", body) or return post("/contents", body) in a synchronous function body without await or fetch. '
      : "Run a JavaScript function body in a private QuickJS workspace. ") +
      "Use return to display a string or JSON value. No console, imports, system or network access except as described here. Globals and the object state persist across calls within this trial. responses is an array of " +
      (direct
        ? "all previous post response objects. " + notes
        : "all previous MCP result strings before host display truncation, in order. No direct API access."),
    { code: stringParam("Synchronous JavaScript function body, e.g. return responses.length") },
  );

// Every trial receives a new WebAssembly VM. All supplied JavaScript executes
// inside QuickJS. The one optional bridge accepts JSON strings only.
export async function sandbox(post?: Backend, native = false) {
  const vm = await newAsyncContext();
  const runtime = vm.runtime;
  runtime.setMemoryLimit((native ? 128 : 32) * 1024 * 1024);
  runtime.setMaxStackSize(512 * 1024);
  let deadline = now() + 1500;
  runtime.setInterruptHandler(() => now() > deadline);
  if (post) {
    vm.newAsyncifiedFunction("sendJson", async (h) => {
      const start = now();
      try {
        const raw = vm.getString(h);
        if (bytes(raw) > 65_536) return vm.newString('{"error":"Body too large"}');
        const [path, body] = JSON.parse(raw);
        if (typeof path !== "string" || !record(body))
          return vm.newString('{"error":"Expected a path and object"}');
        const result = await post(path, body);
        return vm.newString(JSON.stringify(result.response));
      } catch {
        return vm.newString('{"error":"Request failed"}');
      } finally {
        deadline += now() - start;
      }
    }).consume((fn) => vm.setProp(vm.global, "sendJson", fn));
  }
  const init = vm.evalCode(`globalThis.state={};globalThis.responses=[];
    ${post ? "globalThis.post=(path,body)=>{const row=JSON.parse(sendJson(JSON.stringify([path,body])));responses.push(row);return row;}" : ""}`);
  vm.unwrapResult(init).dispose();
  return {
    close: () => vm.dispose(),
    remember: (text: unknown) => {
      deadline = now() + 1000;
      const result = vm.evalCode(`responses.push(JSON.parse(${JSON.stringify(JSON.stringify(text))}))`);
      if (result.error) {
        result.error.dispose();
        return false;
      }
      result.value.dispose();
      return true;
    },
    run: async (code: unknown) => {
      if (typeof code !== "string" || bytes(code) > 65536)
        return { error: true, output: "Expected a JavaScript function body" };
      deadline = now() + (native ? 10_000 : 1500);
      const result = await vm.evalCodeAsync(
        `{const value=(function(){"use strict";\n${code}\n})();typeof value==="string"?value:(JSON.stringify(value)??"undefined")}`,
      );
      if (result.error) {
        const value = vm.dump(result.error);
        result.error.dispose();
        const detail =
          record(value) && typeof value.message === "string"
            ? value.message.slice(0, 300)
            : "Execution failed";
        return { error: true, output: "JavaScript error: " + detail };
      }
      const output = vm.getString(result.value);
      result.value.dispose();
      return { error: false, output };
    },
  };
}
