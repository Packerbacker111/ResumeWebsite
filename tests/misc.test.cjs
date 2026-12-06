const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {test} = require("node:test");
const {formatRate, updateRate} = require("../misc/rates.js");
const read = (path) => readFileSync(new URL(path, `file://${__dirname}/`), "utf8");
const rows = [{date:"2026-12-04",base:"EUR",quote:"ISK",rate:137},{date:"2026-12-04",base:"EUR",quote:"USD",rate:1.0801}];

test("Misc. is footer-only, not indexed, and part of Azure's public-file package", () => {
  const home = read("../index.html");
  const mainFooter = home.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  assert.match(mainFooter, /href="\/misc">Misc\.<\/a>/);
  assert.doesNotMatch(home.replace(mainFooter, ""), /href="\/misc/);
  assert.doesNotMatch(read("../sitemap.xml"), /\/misc/);
  assert.match(read("../misc/index.html"), /name="robots" content="noindex, nofollow"/);
  assert.match(read("../misc/index.html"), /<details[\s\S]*?<summary>/);
  const {routes, globalHeaders} = JSON.parse(read("../staticwebapp.config.json"));
  assert.equal(routes.find((r) => r.route === "/misc").rewrite, "/misc/index.html");
  for (const route of routes.filter((r) => r.route.startsWith("/misc"))) {
    assert.match(route.headers["X-Robots-Tag"], /noindex/);
    assert.match(route.headers["Content-Security-Policy"], /connect-src https:\/\/api\.frankfurter\.dev https:\/\/api\.coinbase\.com 'self';/);
  }
  assert.match(globalHeaders["Content-Security-Policy"], /connect-src 'none'/);
  assert.match(read("../.github/workflows/azure-static-web-apps-zealous-tree-00eae9110.yml"), /cp -R misc _site\/misc/);
});

test("computes the dated ECB cross rate and rejects invalid dates, missing currencies, and stale results", () => {
  assert.deepEqual(formatRate(rows, "2026-12-04"), {amount:"$473.04",date:"2026-12-04",label:"Dec 4, 2026"});
  assert.equal(formatRate(rows, "2026-12-05"), null);
  assert.equal(formatRate([rows[0]], "2026-12-04"), null);
  assert.equal(formatRate([rows[0], {...rows[1], rate:0}], "2026-12-04"), null);
  assert.equal(formatRate([rows[0], {...rows[1], date:"2026-12-03"}], "2026-12-04"), null);
});

test("the dated fallback survives outages; a successful public lookup sends no cookies or referrer", async () => {
  const dom = {"isk-value":{textContent:"$473.04"},"isk-date":{dateTime:"2026-12-04"},"isk-source":{textContent:"Saved rate"}};
  const doc = {getElementById:(id) => dom[id]};
  await updateRate(doc, async () => {throw new Error("offline");});
  assert.equal(dom["isk-source"].textContent, "Saved rate");
  await updateRate(doc, async (url, options) => {
    assert.match(url, /^https:\/\/api\.frankfurter\.dev\//);
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    return {ok:true,json:async () => rows};
  });
  assert.equal(dom["isk-source"].textContent, "Latest published rate");
});

test("Pookie uses the latest final game in season and career totals in the offseason", async () => {
  const {getPookie} = require("../api/pookie-stats");
  const table = (headers, ...entries) => "<table><tr>"+headers.map((s)=>"<th>"+s+"</th>").join("")+"</tr>"+entries.map((r)=>"<tr>"+r.map((s)=>"<td>"+s+"</td>").join("")+"</tr>").join("")+"</table>";
  const calendar = {season:{year:2026},leagues:[{calendar:[
    {value:"2",startDate:"2026-09-06",endDate:"2027-01-12"},
    {value:"3",startDate:"2027-01-13",endDate:"2027-02-15"},
    {value:"4",startDate:"2027-02-16",endDate:"2027-08-01"}
  ]}]};
  const fetcher = async (url) => ({ok:true,text:async()=>url.includes("scoreboard") ? JSON.stringify(calendar)
    : url.endsWith("career") ? table(["YEAR","RATE"],["2026","94.4"],["TOTAL","96.3"])
    : JSON.stringify({filters:[{name:"season",value:"2026"}],names:["QBRating","passingAttempts"],
      seasonTypes:[{categories:[{type:"event",splitType:"2",events:[{eventId:"1",stats:["62.1","29"]},{eventId:"2",stats:["99.0","30"]}]}]}],
      events:{"1":{gameDate:"2026-11-26T01:00Z",gameResult:"L",atVs:"@",opponent:{displayName:"Los Angeles Rams"}},
        "2":{gameDate:"2026-12-06T18:00Z",opponent:{displayName:"New Orleans Saints"}}}})});
  assert.deepEqual(await getPookie(fetcher,new Date("2026-12-05")), {mode:"latest",date:"2026-11-25",opponent:"at Los Angeles Rams",rating:62.1});
  assert.deepEqual(await getPookie(fetcher,new Date("2027-03-01")), {mode:"career",date:"2027-03-01",rating:96.3});
  const page = read("../misc/index.html");
  assert.match(page, /Pookie<\/span>\s*<span class="misc-value"/);
  assert.match(page, /<\/summary>\s*<div class="misc-detail">\s*<p id="pookie-context">Jordan Love/);
});

test("Last.fm requests one week's top artist and exposes only name and count, never profile or key", async () => {
  const {loadTopArtist} = require("../api/lastfm-stats");
  assert.equal(await loadTopArtist({username:"sample",fetcher:async()=>assert.fail("unconfigured fetch")}),null);
  const key="a".repeat(32);
  const result=await loadTopArtist({username:"sample",key,fetcher:async(url,options)=>{
    assert.equal(url.origin,"https://ws.audioscrobbler.com");
    assert.equal(url.searchParams.get("period"),"7day");
    assert.equal(url.searchParams.get("limit"),"1");
    assert.equal(options.redirect,"error");
    return {ok:true,json:async()=>({topartists:{artist:[{name:"A Test Artist",playcount:"9",url:"https://example.com/user"}]}})};
  }});
  assert.deepEqual(result,{artist:"A Test Artist",plays:9});
  assert.deepEqual(await loadTopArtist({username:"sample",key,fetcher:async()=>({ok:true,json:async()=>({topartists:{artist:[]}})})}),{artist:null,plays:0});
});

test("weekly music quietly leaves the handpicked fallback until there is real data", async () => {
  const {updateMusic} = require("../misc/music");
  const elements={"misc-weekly":{hidden:true},"misc-album":{hidden:false},"music-weekly-count":{},"music-weekly-context":{}};
  const doc={getElementById:(id)=>elements[id]};
  await updateMusic(doc,async()=>({ok:true,status:204}));
  assert.equal(elements["misc-album"].hidden,false);
  await updateMusic(doc,async()=>({ok:true,status:200,json:async()=>({artist:"A Test Artist",plays:9})}));
  assert.equal(elements["misc-album"].hidden,true);
  assert.equal(elements["misc-weekly"].hidden,false);
  assert.equal(elements["music-weekly-count"].textContent,"9");
  assert.match(elements["music-weekly-context"].textContent,/A Test Artist.*past 7 days/);
});

test("intraday fallback and chart keep source and precision distinct", async () => {
  const {updateSpot, dailyPoints, updateChart} = require("../misc/rates.js");
  const elements = {"isk-value":{},"isk-date":{},"isk-source":{},"isk-link":{},"isk-chart":{hidden:true},"isk-chart-line":{setAttribute(k,v){this[k]=v;}},"isk-chart-range":{}};
  const doc = {getElementById:(id) => elements[id]};
  const now = Date.parse("2026-12-05T22:00:00Z");
  const spot = async (url, options) => {
    assert.match(url, /^https:\/\/api\.coinbase\.com/);
    assert.equal(options.credentials, "omit");
    return {ok:true,json:async()=>({data:{currency:"USD",rates:{ISK:"125"}}})};
  };
  assert.equal(await updateSpot(doc, spot, now), true);
  assert.equal(elements["isk-value"].textContent, "$480.00");
  assert.match(elements["isk-date"].textContent, /Checked.*22:00 UTC/);
  assert.equal(await updateSpot(doc, async()=>({ok:true,json:async()=>({data:{currency:"EUR",rates:{ISK:"125"}}})}), now), false);
  const history=[...rows,...rows.map(row=>({...row, date:"2026-12-01"})),{...rows[0],date:"2026-12-02"}];
  assert.deepEqual(dailyPoints(history,"2026-11-06","2026-12-05").map(p=>p.date),["2026-12-01","2026-12-04"]);
  assert.equal(await updateChart(doc,async (url)=> {
    assert.match(url,/providers=ECB&from=2026-11-06&to=2026-12-05/);
    return {ok:true,json:async()=>history};
  },now),true);
  assert.equal(elements["isk-chart"].hidden,false);
  assert.match(elements["isk-chart-line"].points,/^4.00,36.00 316.00,36.00$/);
});
