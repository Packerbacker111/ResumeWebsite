"use strict";

const QUOTE_URL = "https://api.ninequantai.com/v1/quote/TSM.US";
const ENTRY_CENTS = 7956;
const MARKET_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
});

function parseClose(payload, now = Date.now()) {
  const quote = payload?.data;
  const date = quote?.as_of;
  const parsed = typeof date === "string" ? Date.parse(date) : NaN;
  if (payload?.code !== 0 || quote?.symbol !== "TSM.US" || quote.currency !== "USD" ||
      quote.venue_mode !== "consolidated" || quote.source !== "eod" ||
      quote.timeliness?.mode !== "eod_only" || quote.delayed !== true ||
      !Number.isFinite(quote.last) || quote.last <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed) ||
      new Date(parsed).toISOString().slice(0, 10) !== date ||
      typeof quote.ts !== "string" || !quote.ts.startsWith(date + "T") ||
      !Number.isFinite(Date.parse(quote.ts)) ||
      date >= MARKET_DATE.format(now) || now - parsed > 10 * 86_400_000) {
    throw new Error("No recent TSM closing price");
  }
  return { asOf: date, priceReturn: (quote.last * 100 / ENTRY_CENTS) - 1 };
}

async function getTsmReturn(fetchQuote = fetch) {
  const response = await fetchQuote(QUOTE_URL, {
    headers: { Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error("TSM quote unavailable");
  return parseClose(await response.json());
}

module.exports = { getTsmReturn, parseClose };
