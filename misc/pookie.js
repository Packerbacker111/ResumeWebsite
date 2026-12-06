"use strict";
async function updatePookie(doc, fetcher) {
  const number = doc.getElementById("pookie-value"), context = doc.getElementById("pookie-context");
  const link = doc.getElementById("pookie-source");
  try {
    const response = await fetcher("/api/misc/pookie", {credentials:"omit",signal:AbortSignal.timeout(9000)});
    if (!response.ok) return;
    const data = await response.json();
    if (data.mode === "pending") {
      number.textContent = "—";
      context.textContent = "Jordan Love · no qualifying game yet this season.";
      return;
    }
    if (!["latest","career"].includes(data.mode) || !Number.isFinite(data.rating) || data.rating < 0 || data.rating > 158.3 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.date ?? "")) return;
    const stamp = new Date(data.date+"T00:00:00Z");
    if (!Number.isFinite(stamp.getTime())) return;
    const date = new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"UTC"}).format(stamp);
    if (data.mode === "latest" && typeof data.opponent !== "string") return;
    number.textContent = data.rating.toFixed(1);
    context.textContent = data.mode === "career" ? "Jordan Love · Career regular-season passer rating · Checked "+date
      : "Jordan Love · Passer rating "+data.opponent.replace(/^@/,"at ")+" · "+date;
    link.href = data.mode === "career" ? "https://www.nfl.com/players/jordan-love/stats/career" : "https://www.espn.com/nfl/player/gamelog/_/id/4036378/jordan-love";
    link.textContent = data.mode === "career" ? "NFL stats" : "ESPN game log";
  } catch (_) { /* Dated saved value remains visible. */ }
}
if (typeof document !== "undefined") void updatePookie(document,fetch);
if (typeof module !== "undefined") module.exports = {updatePookie};
