"use strict";
async function loadTopArtist({username,key,fetcher=fetch}) {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(username ?? "") || !/^[a-fA-F0-9]{32}$/.test(key ?? "")) return null;
  const url = new URL("https://ws.audioscrobbler.com/2.0/");
  url.search = new URLSearchParams({method:"user.getTopArtists", user:username, api_key:key, format:"json", period:"7day", limit:"1"});
  const res = await fetcher(url, {signal:AbortSignal.timeout(4500), redirect:"error"});
  if (!res.ok) throw new Error("Last.fm unavailable");
  const result = await res.json();
  if (result.error || !Array.isArray(result.topartists?.artist)) throw new Error("Last.fm chart unavailable");
  const top = result.topartists.artist[0];
  if (!top) return {artist:null, plays:0};
  const artist = typeof top.name === "string" ? top.name.trim() : "";
  const plays = Number(top.playcount);
  if (!artist || artist.length > 120 || !/^\d{1,7}$/.test(String(top.playcount)) || plays < 1) throw new Error("Last.fm chart malformed");
  return {artist, plays};
}
module.exports = {loadTopArtist};
