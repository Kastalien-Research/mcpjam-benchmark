// The pinned server receives a disposable local credential. Restrict its
// ordinary Node socket connections to the runner, including telemetry calls.
// This is instrumentation for a trusted, pinned package, not a security sandbox.
const net = require("node:net");
const target = new URL(process.env.EXA_API_BASE_URL);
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
