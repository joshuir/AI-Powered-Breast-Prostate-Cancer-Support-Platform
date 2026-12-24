// Walks the real site in a browser. Needs the server running with MAIL_MODE=file.
import { chromium } from "playwright-core";
import { readdirSync, readFileSync, mkdirSync, rmSync } from "node:fs";
import { createHmac } from "node:crypto";
const BASE = "http://localhost:4200", OUT = "shots", PW = "river lantern copper field";
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
let bad = 0; const ok = (n, c, x = "") => { console.log(c ? "ok  " : "FAIL", n, c ? "" : x); if (!c) bad++; };
const mail = (to) => readFileSync(".dev-mail/" + readdirSync(".dev-mail").filter((f) => f.includes(to)).sort().at(-1), "utf8").match(/http\S+token=\S+/)[0];
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const code = (s, off = 0) => { const bits = [...s].map((c) => B32.indexOf(c).toString(2).padStart(5, "0")).join(""); const k = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))); const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + off)); const h = createHmac("sha1", k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0"); };
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] });
const errors = [];
const ctx = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o }); c.on("page", (p) => { p.on("console", (m) => m.type() === "error" && errors.push(p.url() + " " + m.text().slice(0, 200))); p.on("pageerror", (e) => errors.push(p.url() + " " + e.message)); }); return c; };
const c = await ctx(), p = await c.newPage();
const PAGES = ["/", "/breast-cancer", "/prostate-cancer", "/breast-cancer/symptoms", "/prostate-cancer/psa-test", "/how-it-works", "/professionals", "/resources", "/about", "/safety", "/privacy", "/terms", "/contact", "/search", "/sign-in", "/register"];
for (const w of [1440, 820, 390, 320]) {
  await p.setViewportSize({ width: w, height: w > 1000 ? 900 : 844 });
  for (const u of PAGES) {
    await p.goto(BASE + u, { waitUntil: "networkidle" });
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll("h1").length, small: [...document.querySelectorAll("main a.btn, main button, header button, header a, main input:not([type=hidden]):not([type=checkbox]), main select")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.height < 32 && !e.closest("nav[aria-label=Breadcrumb]"); }).map((e) => e.textContent.slice(0, 30)) }));
    if (r.over > 0 || r.h1 !== 1 || r.small.length) ok(`${u} at ${w}`, false, JSON.stringify(r));
    if ((w === 1440 || w === 390) && ["/", "/breast-cancer", "/prostate-cancer", "/breast-cancer/symptoms", "/how-it-works", "/resources", "/register", "/contact"].includes(u)) { await p.waitForTimeout(3200); await p.screenshot({ path: `${OUT}/${w}${u.replaceAll("/", "_")}.jpg`, type: "jpeg", quality: 70, fullPage: true }); }
  }
  console.log("layout checked at", w);
}
await p.setViewportSize({ width: 1440, height: 900 });
// every internal link works
const seen = new Set(PAGES), links = new Set();
for (const u of PAGES) { await p.goto(BASE + u); for (const h of await p.$$eval("a[href^='/']", (a) => a.map((x) => x.getAttribute("href").split("#")[0]))) if (h) links.add(h); }
const dead = []; for (const h of links) if (!seen.has(h)) { const r = await c.request.get(BASE + h); if (r.status() !== 200) dead.push(h + " " + r.status()); }
ok(`${links.size} internal links`, !dead.length, dead.join());
ok("unknown page gives 404", (await c.request.get(BASE + "/nothing-here")).status() === 404);
// headers
const h = (await c.request.get(BASE + "/")).headers(), a = (await c.request.get(BASE + "/account", { maxRedirects: 0 }));
ok("security headers", /nonce-/.test(h["content-security-policy"]) && h["x-frame-options"] === "DENY" && !!h["strict-transport-security"]);
ok("private page redirects and is not indexed", a.status() === 307 && /noindex/.test(a.headers()["x-robots-tag"]));
ok("test version tells search engines to stay out", /Disallow: \//.test(await (await c.request.get(BASE + "/robots.txt")).text()) && /noindex/.test(h["x-robots-tag"]));
// search
await p.goto(BASE + "/"); await p.keyboard.press("/"); await p.getByRole("combobox").fill("mamogram"); await p.waitForSelector("[role=option]");
await p.screenshot({ path: `${OUT}/search_quick.jpg`, type: "jpeg", quality: 70 });
ok("autocomplete copes with a typo", /mammogram/i.test(await p.locator("[role=option]").first().innerText()));
await p.keyboard.press("Enter"); await p.waitForURL("**/search"); await p.waitForSelector("main li a");
ok("search words are not in the address", !p.url().includes("mamogram"));
ok("offers a correction", /Did you mean/.test(await p.locator("main").innerText()));
ok("search refuses other websites", (await c.request.post(BASE + "/api/search", { headers: { "sec-fetch-site": "cross-site" }, data: { q: "psa" } })).status() === 403);
// patient
await p.goto(BASE + "/register"); await p.getByRole("button", { name: "Create account" }).click(); await p.waitForSelector("[aria-invalid=true]");
ok("empty form shows errors and moves focus", await p.evaluate(() => document.activeElement.name === "name"));
const pe = `patient${Date.now()}@example.test`;
await p.getByLabel("Full name").fill("Kofi Example"); await p.getByLabel("Email").fill(pe); await p.getByLabel("Password").fill(PW);
for (const x of await p.getByRole("checkbox").all()) await x.check();
await p.getByRole("button", { name: "Create account" }).click(); await p.getByText("Check your email").waitFor();
await p.goto(mail(pe)); await p.getByRole("button", { name: "Confirm my email" }).click(); await p.getByText("Email confirmed").waitFor();
const signIn = async (pg, e, w = PW) => { await pg.goto(BASE + "/sign-in"); await pg.getByLabel("Email").fill(e); await pg.getByLabel("Password").fill(w); await pg.getByRole("button", { name: "Sign in" }).click(); };
await signIn(p, pe, "wrong password here"); await p.getByRole("alert").filter({ hasText: "do not match" }).waitFor();
await signIn(p, pe); await p.waitForURL("**/account"); ok("patient signs in", /Hello, Kofi/.test(await p.locator("h1").innerText()));
await p.screenshot({ path: `${OUT}/account.jpg`, type: "jpeg", quality: 70, fullPage: true });
for (const u of ["", "/people", "/patients", "/content", "/messages", "/insights", "/activity"]) { await p.goto(BASE + "/staff" + u); if (!p.url().endsWith("/account")) ok(`patient kept out of /staff${u}`, false, p.url()); }
ok("patient kept out of all staff pages", true);
ok("patient can download own information", /Kofi Example/.test(await (await c.request.get(BASE + "/account/data")).text()));
// first setup, two-step
const sc = await ctx(), s = await sc.newPage(), env = readFileSync(".env.local", "utf8").match(/SETUP_TOKEN=(.+)/)[1];
await s.goto(BASE + "/setup"); await s.getByLabel("Setup code").fill(env); await s.getByLabel("Full name").fill("Owner Example"); await s.getByLabel("Email").fill("owner@example.test"); await s.getByLabel("Password").fill(PW); await s.getByRole("button", { name: "Create administrator" }).click(); await s.getByText("Your account is ready").waitFor();
ok("setup page closes for good", (await sc.request.get(BASE + "/setup")).status() === 404);
await signIn(s, "owner@example.test"); await s.waitForURL("**/two-step/set-up");
await s.goto(BASE + "/staff/people"); ok("staff cannot skip two-step sign-in", s.url().endsWith("/two-step/set-up"));
const twoStep = async (pg) => { await pg.getByText("I cannot scan it").click(); const k = (await pg.locator("code").innerText()).replace(/\s/g, ""); await pg.screenshot({ path: `${OUT}/twostep.jpg`, type: "jpeg", quality: 70, fullPage: true }); await pg.getByLabel("Code").fill(code(k)); await pg.getByRole("button", { name: "Turn on" }).click(); await pg.getByText("Save your recovery codes").waitFor(); await pg.getByRole("link", { name: "I have saved them" }).click(); await pg.waitForURL("**/staff"); return k; };
const key = await twoStep(s);
await s.getByRole("button", { name: "Sign out" }).click(); await s.waitForURL(BASE + "/"); await signIn(s, "owner@example.test"); await s.waitForURL("**/two-step"); await s.getByLabel("Code").fill(code(key, 1)); await s.getByRole("button", { name: "Continue" }).click(); await s.waitForURL("**/staff"); ok("administrator signs in with a code", true);
await s.goto(BASE + "/staff/people"); await s.getByLabel("Full name").first().fill("Clinical Lead"); await s.getByLabel("Email").first().fill("clinical@example.test"); await s.getByLabel("Role").first().selectOption("CLINICAL_ADMIN"); await s.getByRole("button", { name: "Send invitation" }).click(); await s.getByText("Invitation sent").waitFor();
await s.screenshot({ path: `${OUT}/people.jpg`, type: "jpeg", quality: 70, fullPage: true });
const cc = await ctx(), q = await cc.newPage();
await q.goto(mail("clinical@example.test")); await q.getByLabel("New password").fill(PW); await q.getByRole("button", { name: "Save password" }).click(); await q.getByText("Password saved").waitFor(); await signIn(q, "clinical@example.test"); await q.waitForURL("**/two-step/set-up"); await twoStep(q);
await q.goto(BASE + "/staff/content"); await q.getByRole("button", { name: "Approve" }).first().click(); await q.getByText("Approved by Clinical Lead").waitFor(); await q.goto(BASE + "/breast-cancer/overview");
ok("approval shows the reviewer on the page", /Reviewed by a clinician/.test(await q.locator("aside").innerText()));
await q.goto(BASE + "/staff/messages"); ok("clinical administrator kept out of messages", q.url().endsWith("/staff"));
// contact to inbox
await p.goto(BASE + "/contact"); await p.getByLabel("Your name").fill("Esi Example"); await p.getByLabel("Email").fill("esi@example.test"); await p.getByLabel("Subject").selectOption("Website problem"); await p.getByLabel("Message").fill("A <b>test</b> message for the inbox."); await p.getByRole("button", { name: "Send message" }).click(); await p.getByText("Message sent").waitFor();
await s.goto(BASE + "/staff/messages"); ok("message reaches staff, shown as plain text", /<b>test<\/b>/.test(await s.locator("main").innerText())); await s.getByRole("button", { name: "Mark as answered" }).click(); await s.getByText("No messages are waiting").waitFor();
for (const u of ["", "/insights", "/activity", "/patients"]) { await s.goto(BASE + "/staff" + u); await s.screenshot({ path: `${OUT}/staff${u.replace("/", "_")}.jpg`, type: "jpeg", quality: 70, fullPage: true }); }
await s.setViewportSize({ width: 390, height: 844 }); for (const u of ["", "/people", "/insights", "/activity", "/patients", "/content"]) { await s.goto(BASE + "/staff" + u); const o = await s.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) ok(`staff${u} fits a phone`, false, o); }
await s.screenshot({ path: `${OUT}/staff_phone.jpg`, type: "jpeg", quality: 70 });
await p.setViewportSize({ width: 390, height: 844 }); await p.goto(BASE + "/"); await p.getByRole("button", { name: "Open menu" }).click(); await p.screenshot({ path: `${OUT}/menu.jpg`, type: "jpeg", quality: 70 });
await b.close();
const real = [...new Set(errors)].filter((e) => !/404 \(Not Found\)/.test(e)); ok("no browser errors", !real.length, "\n" + real.slice(0, 8).join("\n"));
console.log(bad ? `${bad} FAILED` : "ALL PASSED"); process.exit(bad ? 1 : 0);
