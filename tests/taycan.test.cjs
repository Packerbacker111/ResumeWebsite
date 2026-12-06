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

test("Misc. alternates mint and amber and gives the linked Taycan price its own disclosure", () => {
  const page = read("index.html");
  const rows = [...page.matchAll(/<section class="(misc-entry[^"]*)"[^>]*>\s*<p class="misc-index" aria-hidden="true">(\d{2}) \/<\/p>/g)];
  assert.deepEqual(rows.map(([,cls, number]) => [number, cls.includes("misc-entry--amber")]),
    [["01",false],["02",true],["03",false],["04",true],["05",false],["06",true],["07",false],["08",true]]);
  assert.match(page, /class="misc-entry misc-entry--amber" aria-label="Chromatic Preferences">\s*<p class="misc-index" aria-hidden="true">06 \//);
  assert.match(page, /id="taycan-price"[^>]*>\$134,970<\/a>\s*<details[^>]*>\s*<summary>/);
  assert.match(page, /A yellow Porsche Taycan.*lowest verified used listing/);
});

test("the new static cards reveal the measurement without the lore", () => {
  const page = read("index.html");
  const expected = [
    ["Gravitational Resistance", "V6", "Gravity is merely a suggestion.", "A difficulty grade on the V-scale used in bouldering."],
    ["Chromatic Preferences", "<code>\\e[93m</code>", "Objectively correct.", "The ANSI escape sequence for bright yellow terminal text."],
    ["In Memoriam", "3090", "Gone too soon.", "24 GB of GDDR6X. Released September 2020."],
  ];
  for (const [title, value, caption, detail] of expected) {
    const card = page.split('aria-label="' + title + '"')[1]?.split("</section>")[0];
    assert.ok(card, title);
    const [summary, reveal] = card.split("</summary>");
    assert.ok(summary.includes('<span class="misc-value">' + value + '</span>'), title);
    assert.ok(summary.includes(caption), title);
    assert.ok(!summary.includes(detail), title);
    assert.ok(reveal.includes('<p>' + detail + '</p>'), title);
  }
});
