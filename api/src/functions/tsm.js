"use strict";
const { app } = require("@azure/functions");
const { getTsmReturn } = require("../../tsm-return");

let snapshot;
let refreshAfter = 0;
let inFlight;
let saved = false;

app.http("tsm-return", {
  methods: ["GET"], authLevel: "anonymous", route: "misc/tsm",
  async handler() {
    if (Date.now() >= refreshAfter) {
      inFlight ??= getTsmReturn().then(data => {
        if (snapshot && data.asOf < snapshot.asOf) throw new Error("Close regressed");
        snapshot = data;
        saved = false;
        refreshAfter = Date.now() + 30 * 60_000;
      }).catch(() => {
        saved = true;
        refreshAfter = Date.now() + 2 * 60_000;
      }).finally(() => { inFlight = null; });
      await inFlight;
    }
    const headers = { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" };
    if (!snapshot) return { status: 503, jsonBody: { error: "Closing price unavailable" }, headers };
    headers["Cache-Control"] = saved ? "public, max-age=60" : "public, max-age=600";
    return { jsonBody: { ...snapshot, saved }, headers };
  }
});
