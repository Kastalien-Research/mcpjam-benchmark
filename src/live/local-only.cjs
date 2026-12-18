// The pinned server receives a disposable local credential. Restrict its
// ordinary Node socket connections to the runner, including telemetry calls.
// This is instrumentation for a trusted, pinned package, not a security sandbox.
const net = require("node:net");
const target = new URL(process.env.BENCHMARK_LOOPBACK);
const original = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof options === "object" ? options?.host : args[1];
  const port = typeof options === "object" ? options?.port : options;
  if (host !== target.hostname || String(port) !== target.port) {
    process.nextTick(() => this.destroy(new Error("Only the local metered gateway is available.")));
    return this;
  }
  return original.apply(this, args);
};

// The pinned Tavily package hardcodes its origin in Axios. Redirect only its
// authenticated POST transport. Do not change tool schemas, logic or replies.
if (process.env.TAVILY_API_KEY) {
  const http = require("node:http");
  const https = require("node:https");
  https.request = function (options, callback) {
    if (options.hostname !== "api.tavily.com" || options.method !== "POST")
      throw new Error("Unexpected Tavily origin or method");
    return http.request(
      {
        hostname: target.hostname,
        port: target.port,
        method: "POST",
        path: options.path,
        headers: options.headers,
      },
      callback,
    );
  };
}
