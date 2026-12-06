"use strict";

const source = "https://www.nfl.com/players/jordan-love/stats/";
const calendarUrl = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";
const cells = (row) => [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
  .map((match) => match[1].replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim());
const rows = (html) => [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) => cells(match[1]));
const tables = (html) => [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map((match) => rows(match[1]));
function rating(value) {
  if (!/^\d{1,3}(?:\.\d)?$/.test(value ?? "")) return null;
  const result = Number(value);
  return result <= 158.3 ? result : null;
}
function latestGame(payload, year, now) {
  if (payload.filters?.find((filter) => filter.name === "season")?.value !== String(year) ||
      !Array.isArray(payload.names) || !Array.isArray(payload.seasonTypes)) throw new Error("Game season not verified");
  const rate = payload.names.indexOf("QBRating"), attempts = payload.names.indexOf("passingAttempts");
  if (rate < 0 || attempts < 0) throw new Error("Passer rating not available");
  const results = [];
  for (const season of payload.seasonTypes) {
    for (const group of season.categories ?? []) {
      if (group.type !== "event" || !["2","3"].includes(group.splitType)) continue;
      for (const row of group.events ?? []) {
        const event = payload.events?.[row.eventId], stamp = Date.parse(event?.gameDate);
        const value = rating(row.stats?.[rate]);
        const opponent = event?.opponent?.displayName;
        if (!["W","L","T"].includes(event?.gameResult) || !Number.isFinite(stamp) || stamp > now.getTime() ||
            !/^\d+$/.test(row.stats?.[attempts] ?? "") || Number(row.stats[attempts]) === 0 ||
            value === null || !/^[A-Za-z][A-Za-z .'-]{0,44}$/.test(opponent ?? "")) continue;
        results.push({rating:value, opponent:(event.atVs === "@" ? "at " : "vs. ")+opponent,
          date:new Intl.DateTimeFormat("en-CA",{dateStyle:"short",timeZone:"America/Chicago"}).format(stamp),stamp});
      }
    }
  }
  const newest = results.sort((a,b)=>b.stamp-a.stamp)[0];
  return newest ? {rating:newest.rating,date:newest.date,opponent:newest.opponent} : null;
}
function careerRating(html) {
  for (const [header,...entries] of tables(html)) {
    const index = header.indexOf("RATE");
    if (header[0] === "YEAR" && index >= 0) return rating(entries.find((row) => row[0] === "TOTAL")?.[index]);
  }
  return null;
}
function seasonMode(payload, now) {
  const year = payload.season?.year;
  const periods = payload.leagues?.[0]?.calendar;
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Array.isArray(periods)) throw new Error("NFL calendar unavailable");
  const nowMs = now.getTime();
  const period = periods.find((p) => Date.parse(p.startDate) <= nowMs && nowMs < Date.parse(p.endDate) + 60_000);
  // Prefer explicit league periods, not a guessed month cutoff.
  if (period?.value === "2") return {year,type:"regular"};
  if (period?.value === "3") return {year,type:"playoffs"};
  if (["1","4"].includes(period?.value) || [3,4,5,6,7,8].includes(now.getUTCMonth()+1)) return {year,type:"offseason"};
  throw new Error("NFL season not identified");
}
async function getPookie(fetcher=fetch, now=new Date()) {
  async function get(url) {
    const response = await fetcher(url,{signal:AbortSignal.timeout(4500),redirect:"error"});
    if (!response.ok) throw new Error("Sports data unavailable");
    return response.text();
  }
  const calendar = JSON.parse(await get(calendarUrl));
  const mode = seasonMode(calendar,now);
  const today = now.toISOString().slice(0,10);
  if (mode.type === "offseason") {
    const rate = careerRating(await get(source+"career"));
    if (rate === null) throw new Error("Career rating unavailable");
    return {mode:"career",rating:rate,date:today};
  }
  const gameLogUrl = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes/4036378/gamelog?season="+mode.year;
  const game = latestGame(JSON.parse(await get(gameLogUrl)),mode.year,now);
  return game ? {mode:"latest",...game} : {mode:"pending",date:today};
}

module.exports = {latestGame,careerRating,seasonMode,getPookie};
