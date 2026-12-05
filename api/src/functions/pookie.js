"use strict";
const {app} = require("@azure/functions");
const {getPookie} = require("../../pookie-stats");
let snapshot;
let inFlight;
app.http("pookie", {
  methods:["GET"], authLevel:"anonymous", route:"misc/pookie",
  async handler() {
    try {
      if (!snapshot || Date.now() - snapshot.cachedAt > 600_000) {
        inFlight ??= getPookie().then((data) => {snapshot={data,cachedAt:Date.now()};}).finally(() => {inFlight=null;});
        await inFlight;
      }
      return {jsonBody:snapshot.data,headers:{"Cache-Control":"public, max-age=300","X-Robots-Tag":"noindex"}};
    } catch (_) {
      return {status:503,jsonBody:{error:"Rating update unavailable"},headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex"}};
    }
  }
});
