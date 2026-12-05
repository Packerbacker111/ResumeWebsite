const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const read = (file) => readFileSync(join(__dirname, "..", "misc", file), "utf8");
const script = read("taycan.js");
const data = JSON.parse(read("taycan-prices.json"));

async function render(used, offline = false) {
  const link = { textContent: "$134,970", href: data.newBuild.source, setAttribute(name, value) { this[name] = value; } };
  vm.runInNewContext(script, {
    document: { querySelector: () => link }, URL,
    fetch: async () => {
      if (offline) throw new Error("Offline");
      return { ok: true, json: async () => ({ ...data, used }) };
    },
  });
  await new Promise(setImmediate);
  return link;
}

test("the Taycan tag links to the exact saved build even without JavaScript", () => {
  assert.match(read("index.html"), /id="taycan-price" href="https:\/\/porsche-code\.com\/PVYN7ZA0"[^>]*>\$134,970<\/a>/);
});

test("only a fresh active used listing replaces the Taycan build price", async () => {
  const source = "https://dealer.example/listing/1";
  const active = { price: 54000, source, status: "active", checkedAt: new Date(Date.now() - 1000).toISOString() };
  const match = await render(active);
  assert.equal(match.href, source);
  assert.equal(match.textContent, "$54,000");
  for (const candidate of [null, { ...active, status: "sold" }, { ...active, source: "javascript:alert(1)" }, { ...active, checkedAt: "2024-01-01" }, { ...active, checkedAt: "2199-01-01" }]) {
    const fallback = await render(candidate);
    assert.equal(fallback.href, data.newBuild.source);
    assert.equal(fallback.textContent, "$134,970");
  }
  assert.equal((await render(null, true)).href, data.newBuild.source);
});
