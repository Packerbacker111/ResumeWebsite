const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const { parseClose, getTsmReturn } = require("../api/tsm-return");

const read = file => readFileSync(join(__dirname, "..", "misc", file), "utf8");
const now = Date.parse("2026-12-06T05:00:00Z");
const quote = {
  symbol: "TSM.US", currency: "USD", source: "eod", delayed: true, venue_mode: "consolidated",
  timeliness: { mode: "eod_only" }, last: 358.41, as_of: "2026-12-04", ts: "2026-12-04T16:00:00-05:00"
};
const payload = data => ({ code: 0, data });

test("TSM price return uses the USD closing price without dividends", () => {
  const data = parseClose(payload(quote), now);
  assert.equal(data.asOf, "2026-12-04");
  assert.equal((data.priceReturn * 100).toFixed(2), "350.49");
  assert.equal(parseClose(payload({ ...quote, last: 79.56 }), now).priceReturn, 0);
  assert.ok(parseClose(payload({ ...quote, last: 39.78 }), now).priceReturn < 0);
  assert.deepEqual(Object.keys(data).sort(), ["asOf", "priceReturn"]);
});

test("rejects wrong symbols, currencies, invalid prices and dates, stale/future data and intraday quotes", () => {
  for (const patch of [
    { symbol: "2330" }, { currency: "TWD" }, { last: 0 }, { last: "358.41" },
    { last: Infinity }, { as_of: "2026-02-30" }, { as_of: "2026-12-04", ts: "2026-12-05T16:00:00-05:00" },
    { as_of: "2026-11-21", ts: "2026-11-21T16:00:00-05:00" },
    { as_of: "2026-12-06", ts: "2026-12-06T16:00:00-05:00" },
    { source: "intraday" }, { venue_mode: "single_venue" }, { delayed: false }
  ]) assert.throws(() => parseClose(payload({ ...quote, ...patch }), now));
  assert.throws(() => parseClose({ code: 429, data: null }, now));
});

test("single upstream request includes only the public ticker, never private account or basis data", async () => {
  await assert.rejects(getTsmReturn(async (url, options) => {
    assert.equal(url, "https://api.ninequantai.com/v1/quote/TSM.US");
    assert.equal(options.body, undefined);
    assert.deepEqual(options.headers, { Accept: "application/json" });
    return { ok: false };
  }), /TSM quote unavailable/);
});

async function render(data) {
  const elements = {
    "#tsm-return": { textContent: "+350.49%" },
    "#tsm-date": { dateTime: "2026-12-04", textContent: "Dec 4, 2026" },
    "#tsm-status": { textContent: "Saved closing price" },
    "#tsm-source": { href: "https://massive.com/quote/tsm" }
  };
  vm.runInNewContext(read("tsm.js"), {
    document: { querySelector: id => elements[id], addEventListener() {}, hidden: false },
    AbortSignal, fetch: async path => {
      assert.equal(path, "/api/misc/tsm");
      return { ok: Boolean(data), json: async () => data };
    }
  });
  await new Promise(setImmediate);
  return elements;
}

test("page updates with a dated close; failures and stale responses preserve the saved value", async () => {
  const fresh = await render({ asOf: "2026-12-07", priceReturn: -0.12345, saved: false });
  assert.equal(fresh["#tsm-return"].textContent, "-12.35%");
  assert.equal(fresh["#tsm-date"].dateTime, "2026-12-07");
  assert.equal(fresh["#tsm-source"].textContent, "NineQuantAI");
  for (const candidate of [null, { asOf: "2026-12-03", priceReturn: 3, saved: true }]) {
    const fallback = await render(candidate);
    assert.equal(fallback["#tsm-return"].textContent, "+350.49%");
    assert.equal(fallback["#tsm-status"].textContent, "Saved closing price");
  }
});

test("row 05 reveals the purchase date but not the stock", () => {
  const card = read("index.html").split('<section class="misc-entry" aria-label="Financial Moves">')[1]?.split("</section>")[0];
  assert.ok(card);
  assert.match(card, /05 \//);
  const [summary, details] = card.split("</summary>");
  assert.match(summary, /Financial Moves[\s\S]*\+350\.49%[\s\S]*Mom told me not to sell\./);
  assert.doesNotMatch(summary, /July 11, 2022/);
  assert.match(details, /July 11, 2022[\s\S]*dividends aren’t included/);
  assert.doesNotMatch(card, /\b(?:TSMC|NYSE)\b|\/quote\/tsm\b/i);
});
