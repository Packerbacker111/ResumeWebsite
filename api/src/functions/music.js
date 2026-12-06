"use strict";
const {app} = require("@azure/functions");
const {loadTopArtist} = require("../../lastfm-stats");

let snapshot;
let inFlight;
app.http("miscMusic", {
  methods:["GET"], authLevel:"anonymous", route:"misc/music",
  async handler() {
    const headers = {"Cache-Control":"no-store","X-Robots-Tag":"noindex"};
    try {
      if (!snapshot || Date.now() - snapshot.cachedAt > 1_800_000) {
        inFlight ??= loadTopArtist({username:process.env.LASTFM_USERNAME,key:process.env.LASTFM_API_KEY})
          .then((data) => {snapshot={data,cachedAt:Date.now()};}).finally(() => {inFlight=null;});
        await inFlight;
      }
      if (snapshot.data === null) return {status:204,headers};
      return {jsonBody:snapshot.data,headers:{...headers,"Cache-Control":"public, max-age=600"}};
    } catch (_) {
      // Do not log the request URL, which carries the server-side API key.
      return {status:503,jsonBody:{error:"Listening chart unavailable"},headers};
    }
  }
});
