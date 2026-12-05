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
    const result = formatRate(await response.json(), date.dateTime);
    if (!result) return;
    date.dateTime = result.date;
    date.textContent = result.label;
    source.textContent = "Latest published rate";
    if (value.textContent !== result.amount) value.textContent = result.amount;
  } catch (_) {
    // Keep the dated fallback, even if the visitor is offline.
  }
}

if (typeof module !== "undefined") module.exports = {formatRate, updateRate};
if (typeof document !== "undefined") void updateRate(document, fetch);
