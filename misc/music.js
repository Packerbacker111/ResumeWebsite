"use strict";
async function updateMusic(doc, fetcher) {
  const widget = doc.getElementById("misc-weekly");
  const album = doc.getElementById("misc-album");
  if (!widget || !album) return;
  try {
    const response = await fetcher("/api/misc/music",{credentials:"omit",signal:AbortSignal.timeout(7000)});
    if (!response.ok || response.status === 204) return;
    const data = await response.json();
    if (!Number.isSafeInteger(data.plays) || data.plays < 0 || data.plays > 9_999_999 ||
        !(data.plays === 0 ? data.artist === null : typeof data.artist === "string" && data.artist.trim() && data.artist.length <= 120)) return;
    doc.getElementById("music-weekly-count").textContent = new Intl.NumberFormat("en-US").format(data.plays);
    doc.getElementById("music-weekly-context").textContent = data.artist
      ? `${data.artist} · ${data.plays === 1 ? "1 play" : data.plays + " plays"} in the past 7 days. Top artist by Last.fm plays.`
      : "No plays recorded by Last.fm in the past 7 days.";
    album.hidden = true;
    widget.hidden = false;
  } catch (_) { /* Keep the handpicked album if the chart is unavailable. */ }
}
if (typeof document !== "undefined") void updateMusic(document,fetch);
if (typeof module !== "undefined") module.exports={updateMusic};
