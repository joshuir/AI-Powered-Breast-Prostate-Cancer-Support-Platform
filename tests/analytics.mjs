// Proves what Google would receive. The server must run with GA_ID=G-TEST and SITE_INDEXABLE=true.
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] }), c = await b.newContext(), p = await c.newPage(), out = [];
await c.route(/google/, (r) => { out.push(r.request().url()); r.fulfill({ body: "", contentType: "text/javascript" }); });
const U = "http://localhost:4200"; let bad = 0; const ok = (n, x) => { console.log(x ? "ok  " : "FAIL", n); if (!x) bad++; };
await p.goto(U + "/prostate-cancer/symptoms"); await p.waitForTimeout(800); ok("nothing is sent before a choice", !out.length);
await p.getByRole("button", { name: "No thanks" }).click(); await p.goto(U + "/breast-cancer/symptoms"); await p.waitForTimeout(500); ok("nothing is sent after No", !out.length);
await p.getByRole("button", { name: "Analytics choice" }).click(); await p.getByRole("button", { name: "Allow", exact: true }).click(); await p.waitForTimeout(500);
await p.getByRole("link", { name: "Lowering your breast cancer risk" }).click(); await p.waitForURL("**/prevention"); await p.waitForTimeout(500);
const d = await p.evaluate(() => JSON.stringify(window.dataLayer.map((x) => [...x]))); console.log(d);
ok("the script loads after Allow", out.length === 1); ok("only page groups are shared", /health-information/.test(d) && !/symptoms|prevention|breast|prostate/i.test(d));
await p.goto(U + "/register"); ok("never runs on account pages", await p.evaluate(() => !window.dataLayer));
const get = async (u) => (await c.request.get(U + u)).text(), sm = await get("/sitemap.xml");
ok("sitemap lists reviewed medical pages only", /breast-cancer\/overview/.test(sm) && !/psa-test/.test(sm));
ok("unreviewed medical pages stay out of search engines", /name="robots" content="noindex/.test(await get("/prostate-cancer/psa-test")) && !/content="noindex/.test(await get("/breast-cancer/overview")));
await b.close(); process.exit(bad);
