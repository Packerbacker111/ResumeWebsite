"use strict";

const endpoint = "https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD%2CISK&providers=ECB";

function formatRate(rows, earliest) {
  if (!Array.isArray(rows) || rows.length !== 2) return null;
  const usd = rows.find((row) => row?.quote === "USD");
  const isk = rows.find((row) => row?.quote === "ISK");
  if (!usd || !isk || usd.base !== "EUR" || isk.base !== "EUR" ||
      usd.date !== isk.date || typeof usd.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(usd.date) || usd.date < earliest ||
      !Number.isFinite(usd.rate) || usd.rate <= 0 || !Number.isFinite(isk.rate) || isk.rate <= 0) return null;
  const date = new Date(usd.date + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== usd.date) return null;
  const amount = 60000 * usd.rate / isk.rate;
  if (!Number.isFinite(amount)) return null;
  return {
    amount: new Intl.NumberFormat("en-US", {style:"currency", currency:"USD"}).format(amount),
    date: usd.date,
    label: new Intl.DateTimeFormat("en-US", {dateStyle:"medium", timeZone:"UTC"}).format(date)
  };
}

async function updateRate(doc, fetchRate) {
  const value = doc.getElementById("isk-value");
  const date = doc.getElementById("isk-date");
  const source = doc.getElementById("isk-source");
  if (!value || !date || !source) return;
  try {
    const response = await fetchRate(endpoint, {credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(4500)});
    if (!response.ok) return;
    const earliest = date.dataset?.ecbDate || date.dateTime.slice(0, 10);
    const result = formatRate(await response.json(), earliest);
    if (!result) return;
    date.dateTime = result.date;
    date.textContent = result.label;
    if (date.dataset) date.dataset.ecbDate = result.date;
    const link = doc.getElementById("isk-link");
    if (link) { link.href = ecbLink; link.textContent = "ECB reference rates"; }
    source.textContent = "Latest published rate";
    if (value.textContent !== result.amount) value.textContent = result.amount;
  } catch (_) {
    // Keep the dated fallback, even if the visitor is offline.
  }
}


const marketEndpoint = "https://api.coinbase.com/v2/exchange-rates?currency=USD";
const ecbLink = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html";
const refreshMs = 5 * 60 * 1000;
const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const dollars = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD"});

async function updateSpot(doc, fetchRate, now = Date.now()) {
  const value = doc.getElementById("isk-value");
  const date = doc.getElementById("isk-date");
  const source = doc.getElementById("isk-source");
  const link = doc.getElementById("isk-link");
  if (!value || !date || !source || !link) return false;
  try {
    const res = await fetchRate(marketEndpoint, {credentials:"omit", referrerPolicy:"no-referrer", cache:"no-store", signal:AbortSignal.timeout(4500), redirect:"error"});
    if (!res.ok) return false;
    const {data} = await res.json();
    const raw = data?.rates?.ISK;
    if (data?.currency !== "USD" || typeof raw !== "string" || !/^\d+(?:\.\d+)?$/.test(raw)) return false;
    const isk = Number(raw);
    if (!Number.isFinite(isk) || isk <= 0 || !Number.isFinite(60000 / isk)) return false;
    const amount = dollars.format(60000 / isk);
    date.dateTime = new Date(now).toISOString();
    const checked = new Intl.DateTimeFormat("en-GB", {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit", timeZone:"UTC"}).format(now);
    date.textContent = "Checked " + checked + " UTC";
    source.textContent = "Indicative rate";
    link.href = marketEndpoint;
    link.textContent = "Coinbase";
    if (value.textContent !== amount) value.textContent = amount;
    return true;
  } catch (_) {
    return false;
  }
}

function dailyPoints(rows, from, through) {
  if (!Array.isArray(rows) || rows.length > 64) return [];
  const days = new Map();
  for (const row of rows) {
    if (row?.base !== "EUR" || !["USD","ISK"].includes(row.quote) ||
        typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
        row.date < from || row.date > through || !Number.isFinite(row.rate) || row.rate <= 0) continue;
    const timestamp = Date.parse(row.date + "T00:00:00Z");
    if (!Number.isFinite(timestamp) || utcDay(timestamp) !== row.date) continue;
    const day = days.get(row.date) ?? {};
    day[row.quote] = row.rate;
    days.set(row.date, day);
  }
  return [...days.entries()].sort(([a],[b]) => a.localeCompare(b))
    .filter(([,row]) => row.USD && row.ISK)
    .map(([date,row]) => ({date, amount:60000 * row.USD / row.ISK}))
    .filter(({amount}) => Number.isFinite(amount));
}

async function updateChart(doc, fetchRate, now = Date.now()) {
  const figure = doc.getElementById("isk-chart");
  const line = doc.getElementById("isk-chart-line");
  const range = doc.getElementById("isk-chart-range");
  if (!figure || !line || !range) return false;
  const from = utcDay(now - 29 * 86400000);
  const through = utcDay(now);
  try {
    const url = endpoint + "&from=" + from + "&to=" + through;
    const res = await fetchRate(url, {credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(4500)});
    if (!res.ok) return false;
    const data = dailyPoints(await res.json(), from, through);
    if (data.length < 2) return false;
    const min = Math.min(...data.map((point) => point.amount));
    const max = Math.max(...data.map((point) => point.amount));
    const mid = (min + max) / 2;
    const span = Math.max(max - min, 1);
    const first = Date.parse(data[0].date);
    const last = Date.parse(data.at(-1).date);
    line.setAttribute("points", data.map((point) =>
      (4 + 312 * (Date.parse(point.date) - first) / (last - first)).toFixed(2) + "," +
      (36 - 30 * (point.amount - mid) / span).toFixed(2)).join(" "));
    const dateText = new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", timeZone:"UTC"});
    range.textContent = dateText.format(first) + "–" + dateText.format(last) + " · " + dollars.format(min) + "–" + dollars.format(max);
    figure.hidden = false;
    return true;
  } catch (_) {
    return false;
  }
}

function startIsk(doc, fetchRate) {
  let lastAttempt = -Infinity;
  let pending = false;
  let chartLoaded = false;
  const retry = async () => {
    if (doc.hidden || pending || Date.now() - lastAttempt < refreshMs) return;
    lastAttempt = Date.now();
    pending = true;
    try {
      if (!(await updateSpot(doc, fetchRate))) await updateRate(doc, fetchRate);
    } finally {
      pending = false;
    }
  };
  const details = doc.getElementById("isk-details");
  if (details) details.addEventListener("toggle", async () => {
    if (details.open && !chartLoaded) {
      chartLoaded = true;
      chartLoaded = await updateChart(doc, fetchRate);
    }
  });
  doc.addEventListener("visibilitychange", retry);
  setInterval(retry, refreshMs);
  void retry();
}

if (typeof module !== "undefined") module.exports = {formatRate, updateRate, updateSpot, dailyPoints, updateChart};
if (typeof document !== "undefined") startIsk(document, fetch);
