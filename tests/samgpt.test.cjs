const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const test = require("node:test");

const read = path => readFileSync(join(__dirname, "..", path), "utf8");
test("Independent Projects links both SamGPT and RPM, with SamGPT packaged for Azure", () => {
  const home = read("index.html");
  const projects = home.slice(home.indexOf('id="tinkering"'), home.indexOf('id="experiments-title"'));
  assert.match(projects, /href="samgpt\.html"/);
  assert.match(projects, /href="rpm\.html"/);
  assert.match(read(".github/workflows/azure-static-web-apps-zealous-tree-00eae9110.yml"), /cp index\.html[^\n]+samgpt\.html samgpt\.css[^\n]+_site\//);
});

test("SamGPT walkthrough works as native disclosures without an app or model connection", () => {
  const page = read("samgpt.html");
  assert.match(page, /href="#walkthrough"/);
  assert.match(page, /id="walkthrough"/);
  assert.match(page, /interactive illustration, not a live model/);
  assert.equal((page.match(/<details\b/g) || []).length, 3);
  assert.equal((page.match(/<summary>/g) || []).length, 3);
  assert.match(page, /Needs more evidence/);
  assert.doesNotMatch(page, /(?:127\.0\.0\.1|localhost|\/api\/)/);
  assert.deepEqual([...page.matchAll(/<script src="([^"]+)"/g)].map(match => match[1].split("?")[0]), ["theme.js"]);
});
