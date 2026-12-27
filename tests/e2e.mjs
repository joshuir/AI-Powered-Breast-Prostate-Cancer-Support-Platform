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
// Stand-in for OpenStreetMap. Start the site with OVERPASS_URL=http://127.0.0.1:4301/api/interpreter NOMINATIM_URL=http://127.0.0.1:4301
const http = await import("node:http");
http.createServer((req, res) => { req.resume(); req.on("end", () => { res.setHeader("content-type", "application/json"); res.end(req.url.startsWith("/search") ? JSON.stringify([{ display_name: "Ho, Volta Region, Ghana", lat: "6.6008", lon: "0.4713" }]) : JSON.stringify({ elements: [{ type: "node", id: 1, lat: 5.61, lon: -0.19, tags: { amenity: "hospital", name: "Test Teaching Hospital", emergency: "yes", "operator:type": "government", phone: "+233 30 000 0000", "healthcare:speciality": "oncology" } }, { type: "node", id: 2, lat: 5.7, lon: -0.2, tags: { amenity: "clinic", name: "Far Clinic", "operator:type": "private" } }] })); }); }).listen(4301);
const ctx = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o }); await c.route(/^https:\/\/(maps|www)\.google\.com\//, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>map</title>" })); c.on("page", (p) => { p.on("console", (m) => m.type() === "error" && errors.push(p.url() + " " + m.text().slice(0, 1500))); p.on("pageerror", (e) => errors.push(p.url() + " " + e.message)); }); return c; };
const c = await ctx(), p = await c.newPage();
const PAGES = ["/", "/knowledge", "/knowledge/liver-cancer", "/knowledge/cancer-staging", "/dictionary", "/dictionary/biopsy", "/assessment", "/specialists", "/hospitals", "/breast-cancer", "/prostate-cancer", "/breast-cancer/symptoms", "/prostate-cancer/psa-test", "/how-it-works", "/professionals", "/resources", "/about", "/safety", "/privacy", "/terms", "/contact", "/search", "/sign-in", "/register"];
for (const w of [1440, 820, 390, 320]) {
  await p.setViewportSize({ width: w, height: w > 1000 ? 900 : 844 });
  for (const u of PAGES) {
    await p.goto(BASE + u, { waitUntil: "networkidle" });
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll("h1").length, small: [...document.querySelectorAll("main a.btn, main button, header button, header a, main input:not([type=hidden]):not([type=checkbox]), main select")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.height < 32 && !e.closest("nav[aria-label=Breadcrumb]"); }).map((e) => e.textContent.slice(0, 30)) }));
    if (r.over > 0 || r.h1 !== 1 || r.small.length) ok(`${u} at ${w}`, false, JSON.stringify(r));
    if ((w === 1440 || w === 390) && ["/", "/knowledge", "/knowledge/liver-cancer", "/dictionary", "/assessment", "/specialists", "/breast-cancer", "/how-it-works", "/register"].includes(u)) { await p.waitForTimeout(3200); await p.screenshot({ path: `${OUT}/${w}${u.replaceAll("/", "_")}.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true }); }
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
// back to top, by mouse and keyboard
for (const w of [1440, 820, 390]) { await p.setViewportSize({ width: w, height: 844 }); await p.goto(BASE + "/"); const top = p.locator("button[aria-label='Back to top']"); const before = await top.getAttribute("data-on"); await p.evaluate(() => scrollTo({ top: 2000, behavior: "instant" })); await p.waitForSelector("button[aria-label='Back to top'][data-on=true]"); await (w === 390 ? top.press("Enter") : top.click()); await p.waitForFunction(() => scrollY < 5); await p.waitForSelector("button[aria-label='Back to top'][data-on=false]", { state: "attached" }); ok(`back to top works at ${w}`, before === "false" && (await p.evaluate(() => document.activeElement.id)) === "main"); }
// breast and prostate: cards apart, and words never under the drawing
for (const w of [320, 360, 390, 414, 600, 767, 768, 820, 912, 1024, 1280, 1440, 1920]) { await p.setViewportSize({ width: w, height: 900 }); await p.goto(BASE + "/");
  const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5, r = await p.evaluate(() => [...document.querySelectorAll("#centres > div")].map((e) => { const q = e.getBoundingClientRect(); return { left: q.left, right: q.right, top: q.top, bottom: q.bottom, spill: [...e.querySelectorAll("*")].some((x) => { const y = x.getBoundingClientRect(); return y.width && (y.right > q.right + 1 || y.bottom > q.bottom + 1); }) }; }));
  const gap = Math.max(r[1].left - r[0].right, r[1].top - r[0].bottom); if (r.length !== 2 || hit(r[0], r[1]) || gap < 24 || r.some((x) => x.spill)) ok(`centre cards apart at ${w}`, false, JSON.stringify(r));
  for (const u of ["/breast-cancer", "/prostate-cancer"]) { await p.goto(BASE + u); const o = await p.evaluate(() => { const box = (e) => { const q = e.getBoundingClientRect(); return { left: q.left, right: q.right, top: q.top, bottom: q.bottom }; }, range = (e) => { const g = document.createRange(); g.selectNodeContents(e); return box(g); }; const h = document.querySelector("main header"); return { art: box(h.querySelector("svg.art")), words: [...h.querySelectorAll("h1, p, nav")].map(range), over: document.documentElement.scrollWidth - innerWidth }; }); if (o.over > 0 || o.words.some((x) => hit(x, o.art))) ok(`${u} words clear of the drawing at ${w}`, false, JSON.stringify(o)); } }
ok("breast and prostate sections never overlap, at 13 widths", !bad); await p.setViewportSize({ width: 1440, height: 900 });
// headers
const h = (await c.request.get(BASE + "/")).headers(), a = (await c.request.get(BASE + "/account", { maxRedirects: 0 }));
ok("security headers", /nonce-/.test(h["content-security-policy"]) && h["x-frame-options"] === "DENY" && !!h["strict-transport-security"]);
ok("private page redirects and is not indexed", a.status() === 307 && /noindex/.test(a.headers()["x-robots-tag"]));
ok("test version tells search engines to stay out", /Disallow: \//.test(await (await c.request.get(BASE + "/robots.txt")).text()) && /noindex/.test(h["x-robots-tag"]));
// search
await p.goto(BASE + "/", { waitUntil: "networkidle" }); await p.keyboard.press("/"); await p.getByRole("combobox").first().fill("mamogram"); await p.waitForSelector("[role=option]");
await p.screenshot({ path: `${OUT}/search_quick.jpg`, type: "jpeg", quality: 70, caret: "initial" });
ok("autocomplete copes with a typo", /mammogram/i.test(await p.locator("[role=option]").first().innerText()));
await p.keyboard.press("Enter"); await p.waitForURL("**/search"); await p.waitForSelector("main li a");
ok("search words are not in the address", !p.url().includes("mamogram"));
ok("offers a correction", await p.getByText("Did you mean").waitFor({ timeout: 8000 }).then(() => true, () => false));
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
await signIn(p, pe); await p.waitForURL("**/account"); ok("patient signs in", /Welcome, Kofi/.test(await p.locator("h1").innerText()));
await p.screenshot({ path: `${OUT}/account.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
for (const u of ["", "/people", "/patients", "/content", "/messages", "/insights", "/activity"]) { await p.goto(BASE + "/staff" + u); if (!p.url().endsWith("/account")) ok(`patient kept out of /staff${u}`, false, p.url()); }
ok("patient kept out of all staff pages", true);
ok("patient can download own information", /Kofi Example/.test(await (await c.request.get(BASE + "/account/data")).text()));
// first setup, two-step
const sc = await ctx(), s = await sc.newPage(), env = readFileSync(".env.local", "utf8").match(/SETUP_TOKEN=(.+)/)[1];
await s.goto(BASE + "/setup"); await s.getByLabel("Setup code").fill(env); await s.getByLabel("Full name").fill("Owner Example"); await s.getByLabel("Email").fill("owner@example.test"); await s.getByLabel("Password").fill(PW); await s.getByRole("button", { name: "Create administrator" }).click(); await s.getByText("Your account is ready").waitFor();
ok("setup page closes for good", (await sc.request.get(BASE + "/setup")).status() === 404);
await signIn(s, "owner@example.test"); await s.waitForURL("**/two-step/set-up");
await s.goto(BASE + "/staff/people"); ok("staff cannot skip two-step sign-in", s.url().endsWith("/two-step/set-up"));
const twoStep = async (pg) => { await pg.getByText("I cannot scan it").click(); const k = (await pg.locator("code").innerText()).replace(/\s/g, ""); await pg.screenshot({ path: `${OUT}/twostep.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true }); await pg.getByLabel("Code").fill(code(k)); await pg.getByRole("button", { name: "Turn on" }).click(); await pg.getByText("Save your recovery codes").waitFor(); await pg.getByRole("link", { name: "I have saved them" }).click(); await pg.waitForURL(/\/(staff|clinic)$/); return k; };
const key = await twoStep(s);
await s.getByRole("button", { name: "Sign out" }).click(); await s.waitForURL(BASE + "/"); await signIn(s, "owner@example.test"); await s.waitForURL("**/two-step"); await s.getByLabel("Code").fill(code(key, 1)); await s.getByRole("button", { name: "Continue" }).click(); await s.waitForURL("**/staff"); ok("administrator signs in with a code", true);
await s.goto(BASE + "/staff/people"); await s.getByLabel("Full name").first().fill("Clinical Lead"); await s.getByLabel("Email").first().fill("clinical@example.test"); await s.getByLabel("Role").first().selectOption("CLINICAL_ADMIN"); await s.getByRole("button", { name: "Send invitation" }).click(); await s.getByText("Invitation sent").waitFor();
await s.screenshot({ path: `${OUT}/people.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
const cc = await ctx(), q = await cc.newPage();
await q.goto(mail("clinical@example.test")); await q.getByLabel("New password").fill(PW); await q.getByRole("button", { name: "Save password" }).click(); await q.getByText("Password saved").waitFor(); await signIn(q, "clinical@example.test"); await q.waitForURL("**/two-step/set-up"); await twoStep(q);
await q.goto(BASE + "/staff/content?kind=topic"); await q.getByRole("button", { name: "Approve" }).first().click(); await q.getByText("Approved by Clinical Lead").waitFor(); await q.goto(BASE + "/breast-cancer/overview");
ok("approval shows the reviewer on the page", /Reviewed by a clinician/.test(await q.locator("aside").innerText()));
await q.goto(BASE + "/staff/messages"); ok("clinical administrator kept out of messages", q.url().endsWith("/staff"));
// contact to inbox
await p.goto(BASE + "/contact"); await p.getByLabel("Your name").fill("Esi Example"); await p.getByLabel("Email").fill("esi@example.test"); await p.getByLabel("Subject").selectOption("Website problem"); await p.getByLabel("Message").fill("A <b>test</b> message for the inbox."); await p.getByRole("button", { name: "Send message" }).click(); await p.getByText("Message sent").waitFor();
await s.goto(BASE + "/staff/messages"); ok("message reaches staff, shown as plain text", /<b>test<\/b>/.test(await s.locator("main").innerText())); await s.getByRole("button", { name: "Mark as answered" }).click(); await s.getByText("No messages are waiting").waitFor();
for (const u of ["", "/insights", "/activity", "/patients"]) { await s.goto(BASE + "/staff" + u); await s.screenshot({ path: `${OUT}/staff${u.replace("/", "_")}.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true }); }
await s.setViewportSize({ width: 390, height: 844 }); for (const u of ["", "/people", "/insights", "/activity", "/patients", "/content"]) { await s.goto(BASE + "/staff" + u); const o = await s.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) ok(`staff${u} fits a phone`, false, o); }
await s.screenshot({ path: `${OUT}/staff_phone.jpg`, type: "jpeg", quality: 70, caret: "initial" });

// care: a doctor joins, is confirmed, opens hours; a patient checks symptoms, books, uploads; the doctor reviews
await s.setViewportSize({ width: 1440, height: 900 });
await s.goto(BASE + "/staff/people"); await s.getByLabel("Full name").first().fill("Ama Mensah"); await s.getByLabel("Email").first().fill("doctor@example.test"); await s.getByLabel("Role").first().selectOption("DOCTOR"); await s.getByRole("button", { name: "Send invitation" }).click(); await s.getByText("Invitation sent").waitFor();
const dc = await ctx(), d = await dc.newPage();
await d.goto(mail("doctor@example.test")); await d.getByLabel("New password").fill(PW); await d.getByRole("button", { name: "Save password" }).click(); await d.getByText("Password saved").waitFor(); await signIn(d, "doctor@example.test"); await d.waitForURL("**/two-step/set-up"); await twoStep(d);
await d.goto(BASE + "/clinic"); ok("doctor sees the clinic and is told to add a registration", /Add your professional registration/.test(await d.locator("main").innerText()));
await d.goto(BASE + "/account"); await d.getByLabel("Profession").fill("Clinical oncologist"); await d.getByLabel("Registration body").fill("Medical and Dental Council, Ghana"); await d.getByLabel("Registration number").fill("MDC/TEST/0001"); await d.getByRole("button", { name: "Save registration" }).click(); await d.getByText("Waiting for a clinical administrator").waitFor();
await q.goto(BASE + "/staff/people"); await q.getByRole("button", { name: "I have checked this registration" }).click(); await q.waitForLoadState("networkidle");
await d.goto(BASE + "/clinic/profile"); await d.getByLabel("Where you see patients").fill("Korle Bu Teaching Hospital, Accra"); await d.getByLabel("Qualifications").fill("MBChB, FWACS"); await d.getByLabel("Years of experience").fill("12"); await d.getByLabel("Hospital affiliations").fill("Korle Bu Teaching Hospital"); await d.getByLabel("Certifications").fill("Breast Oncology Certificate, 2020\nGood Clinical Practice, 2025"); await d.getByLabel("About you").fill("I treat breast and prostate cancer, and I explain every step in plain words."); await d.getByLabel("Breast cancer").check(); await d.getByLabel("Prostate cancer").check(); await d.getByLabel("Online (video)").check(); await d.getByLabel("In person").check(); await d.getByLabel("Show my profile in the specialist directory").check(); await d.getByRole("button", { name: "Save profile" }).click(); await d.getByRole("status").filter({ hasText: /saved/i }).waitFor();
await d.goto(BASE + "/clinic/availability");
for (const day of ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]) { await d.getByRole("checkbox", { name: day }).check(); await d.getByLabel(`${day} from`).fill("00:00"); await d.getByLabel(`${day} to`).fill("23:30"); }
await d.getByRole("button", { name: "Save opening hours" }).click(); await d.getByRole("status").filter({ hasText: /saved/i }).waitFor();
await p.setViewportSize({ width: 1440, height: 900 });
// symptom check through the real form
await p.goto(BASE + "/assessment"); await p.getByRole("button", { name: "Continue" }).click(); await p.getByText("Please tick the box").waitFor(); ok("check needs the consent box", true);
await p.getByRole("checkbox", { name: /I understand/ }).check(); await p.getByRole("button", { name: "Continue" }).click();
await p.getByRole("checkbox", { name: /Chest pain/i }).first().check().catch(() => {}); ok("an emergency sign shows the 112 alert", await p.getByText("Get emergency help now").isVisible().catch(() => false));
await p.getByRole("checkbox", { name: /Chest pain/i }).first().uncheck().catch(() => {}); await p.getByRole("button", { name: "Continue" }).click();
await p.getByLabel("Your age in years").fill("58"); await p.getByText("Male", { exact: true }).click(); await p.getByRole("button", { name: "Continue" }).click();
await p.getByText("Losing weight without trying").click(); await p.getByText("Tiredness that does not get better with rest").click(); await p.getByRole("button", { name: "Continue" }).click();
for (const f of await p.locator("fieldset").all()) await f.getByText("More than 3 weeks").click();
await p.getByRole("button", { name: "Continue" }).click(); await p.getByText("Used to smoke").click(); await p.getByRole("button", { name: "Continue" }).click();
await p.getByRole("button", { name: "See my result" }).click(); await p.locator("#urgency").waitFor({ timeout: 60000 });
await p.screenshot({ path: `${OUT}/assessment_result.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
const res = await p.locator("main").innerText();
ok("result gives an urgency and never a diagnosis", /See a doctor within days|See a health worker soon|next check-up|emergency help/.test(res) && !/you have cancer|you do not have cancer/i.test(res));
ok("result is saved to the account", /Saved to your account/.test(res));
ok("result shows the AI disclaimer, guideline match and limits", res.includes("AI can make mistakes. Predictions are not medical diagnoses and should not replace professional medical advice.") && /How sure is this\?/.test(res) && /match to referral guidelines/.test(res) && /A doctor must confirm/.test(res));
// booking
await p.goto(BASE + "/specialists"); ok("published doctor is in the directory", /Ama Mensah/.test(await p.locator("main").innerText()));
await p.getByRole("link", { name: /Ama Mensah/ }).click(); await p.waitForURL("**/specialists/*");
ok("specialist page shows credentials", /MBChB, FWACS/.test(await p.locator("main").innerText()) && /12 years in practice/.test(await p.locator("main").innerText()) && /Registration confirmed/.test(await p.locator("main").innerText()));
await p.getByText("Online video call").click(); await p.getByRole("button", { name: /Next available/ }).click();
for (const w of [1440, 390, 320]) { await p.setViewportSize({ width: w, height: 844 }); const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 0) ok(`booking fits ${w}`, false, ov); } await p.setViewportSize({ width: 1440, height: 900 });
await p.getByLabel(/What would you like to discuss/).fill("Weight loss and tiredness for two months."); await p.screenshot({ path: `${OUT}/booking.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
await p.getByRole("button", { name: "Confirm booking" }).click(); await p.waitForURL("**/account/appointments?booked=*"); ok("booking confirmed", /Booked/.test(await p.locator("main").innerText()));
// photo, reminders, back to top
const shot = await p.screenshot({ type: "png", clip: { x: 0, y: 0, width: 300, height: 200 } });
await p.goto(BASE + "/account"); await p.locator("#profile-photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: shot }); await p.locator("main section img").first().waitFor(); ok("patient adds a profile photo", /^data:image\/jpeg/.test(await p.locator("main section img").first().getAttribute("src")));
await p.locator("#profile-photo").setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not a photo") }); await p.getByText("could not be opened as a photo").waitFor(); ok("a broken photo is refused politely", true);
await p.goto(BASE + "/account/notifications"); await p.getByLabel("3 hours").check(); await p.getByRole("button", { name: "Save reminders" }).click(); await p.getByText("Your upcoming appointments use these reminders").waitFor(); await p.goto(BASE + "/account"); ok("reminder times can be changed", /24 hours, 3 hours and 1 hour before/.test(await p.locator("main").innerText()));
// documents
await p.goto(BASE + "/account/documents"); await p.getByLabel("What is it?").selectOption("Blood or laboratory test");
await p.getByLabel("File").setInputFiles({ name: "not-really.pdf", mimeType: "application/pdf", buffer: Buffer.from("this is not a pdf") }); await p.getByRole("button", { name: "Upload" }).click(); await p.getByText("Upload a PDF, JPEG").waitFor(); ok("a fake file is refused", true);
await p.getByLabel("File").setInputFiles({ name: "blood-test.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF") }); await p.getByRole("button", { name: "Upload" }).click(); await p.getByRole("link", { name: "Blood or laboratory test" }).waitFor();
await p.getByRole("link", { name: "Blood or laboratory test" }).click(); await p.waitForURL("**/view"); const fileHref = await p.getByRole("link", { name: "Download" }).getAttribute("href");
ok("patient downloads own file", (await c.request.get(BASE + fileHref)).status() === 200);
const scan = await p.screenshot({ clip: { x: 0, y: 0, width: 480, height: 320 } });
await p.goto(BASE + "/account/documents"); await p.getByLabel("File").setInputFiles({ name: "breast-mri.png", mimeType: "image/png", buffer: scan }); await p.getByLabel("What is it?").selectOption("MRI scan"); await p.getByLabel(/Date of the scan/).fill(new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10)); await p.getByLabel(/Body area/).fill("left breast"); await p.getByRole("button", { name: "Upload" }).click(); await p.getByRole("link", { name: "MRI scan, left breast" }).waitFor(); ok("patient shares a scan with date and body area", true);
// health profile with consent
const fillHealth = async () => { await p.getByLabel("Medicines you take").fill("Metformin 500 mg twice a day"); await p.getByLabel("Allergies").fill("Penicillin: rash"); await p.getByLabel("Family history").fill("Mother had breast cancer at 52"); await p.getByLabel("Tobacco").selectOption("former"); };
await p.goto(BASE + "/account/profile"); await fillHealth(); await p.getByRole("button", { name: "Save health profile" }).click(); await p.getByText("Your care team can see the changes").waitFor(); ok("health profile saved (consent given at sign-up)", true);
await p.getByText("Withdraw consent and delete my health profile").click(); await p.getByLabel(/I understand my health profile will be deleted/).check(); await p.getByRole("button", { name: "Withdraw and delete" }).click(); await p.getByText("Consent withdrawn").waitFor();
ok("withdrawing consent deletes the health profile", (await p.getByLabel("Medicines you take").inputValue()) === "");
await fillHealth(); await p.getByRole("button", { name: "Save health profile" }).click(); await p.getByText("Please tick the box to agree").waitFor(); ok("saving again needs fresh consent", (await p.getByLabel("Medicines you take").inputValue()) === "Metformin 500 mg twice a day");
await p.getByText("I agree to Anidaso storing this health information").click(); await p.getByRole("button", { name: "Save health profile" }).click(); await p.getByText("Your care team can see the changes").waitFor(); ok("health profile saved after consent", true);
// doctor side
await d.goto(BASE + "/clinic"); const clinicText = await d.locator("main").innerText(); ok("doctor sees the patient and the check to review", /Kofi Example/.test(clinicText) && /Symptom checks to review/.test(clinicText));
await d.screenshot({ path: `${OUT}/clinic.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
await d.locator("#patients a").first().click(); await d.waitForURL("**/clinic/patients/*"); const rec = d.url();
const recText = await d.locator("main").innerText();
ok("doctor sees the booking reason, documents and health profile", /Weight loss and tiredness/.test(recText) && /Blood or laboratory test/.test(recText) && /MRI scan, left breast/.test(recText) && /Metformin/.test(recText) && /Allergies:\s*Penicillin/.test(recText));
await d.screenshot({ path: `${OUT}/clinic_record.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
await d.getByRole("link", { name: /MRI scan, left breast/ }).click(); await d.waitForURL("**/clinic/documents/*");
const img = d.locator("main img").first(); await img.waitFor(); const bb = await img.boundingBox(); await d.mouse.click(bb.x + bb.width * 0.3, bb.y + bb.height * 0.4);
await d.getByLabel("Label for mark 1").fill("Area to compare with the next scan"); await d.getByLabel("Feedback for the patient").fill("The scan looks reassuring. I have marked one area to compare next time."); await d.getByRole("button", { name: "Send feedback" }).click(); await d.getByText("Feedback saved").waitFor();
ok("doctor reviews a scan with a mark", /Earlier feedback/.test(await d.locator("main").innerText()));
await d.screenshot({ path: `${OUT}/clinic_scan.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
await d.goto(rec);
await d.getByLabel("New note").fill("Blood tests look normal. Please come in for a follow-up chat."); await d.getByText("Show this note to the patient").click(); await d.getByRole("button", { name: "Save note" }).click(); await d.getByText("Shared with patient").waitFor();
await d.getByLabel("New note").fill("Private: consider a CT scan."); await d.getByRole("button", { name: "Save note" }).click(); await d.getByText("Care team only").waitFor();
await d.getByLabel("What needs to happen").fill("Repeat blood test"); await d.getByLabel("Due").fill(new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10)); await d.getByRole("button", { name: "Add follow-up" }).click(); await d.getByText("Repeat blood test").waitFor();
await d.getByRole("link", { name: /Needs review/ }).first().click(); await d.waitForURL("**/clinic/assessments/*");
await d.getByLabel("Review for the patient").fill("Thank you. Weight loss with tiredness needs blood tests, which we have booked."); await d.getByRole("button", { name: "Save review" }).click(); await d.getByRole("status").filter({ hasText: /saved/i }).waitFor();
await d.screenshot({ path: `${OUT}/clinic_review.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
await d.goto(BASE + "/clinic/appointments"); await d.getByText("Manage").first().click(); await d.getByLabel("Another video link (optional)").fill("https://meet.example.test/abc"); await d.getByRole("button", { name: "Save", exact: true }).click(); await d.locator("form [role=status]").filter({ hasText: /saved/i }).waitFor();
const was = await d.locator("main li[id^=a-] strong").first().innerText(); await d.getByLabel("New time").selectOption({ index: 5 }); await d.getByRole("button", { name: "Move appointment" }).click(); await d.waitForFunction((t) => document.querySelector("main li[id^=a-] strong")?.innerText !== t, was, { timeout: 15000 });
ok("doctor moves an appointment", true);
for (const [v, t] of [["day", /Open for booking|Kofi|no open times on this day/], ["week", /Kofi Example/], ["month", /20\d\d/]]) { await d.goto(BASE + "/clinic/schedule?view=" + v); let seen = await d.locator("main").innerText(); if (v === "week" && !t.test(seen)) { await d.getByRole("link", { name: "Next week" }).click(); await d.getByText("Kofi Example").first().waitFor(); seen = await d.locator("main").innerText(); } /* near a weekend the booking is next week */ ok(`${v} view opens`, t.test(seen)); }
await d.goto(BASE + "/clinic/schedule?view=month"); await d.getByRole("link", { name: "Next month" }).click(); await d.waitForURL("**date=*-01"); ok("month view moves to the next month", true);
// the patient sees it all
await p.goto(BASE + "/account"); const home = await p.locator("main").innerText(); await p.screenshot({ path: `${OUT}/patient_home.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
ok("patient sees shared note, follow-up and care team", /Blood tests look normal/.test(home) && /Repeat blood test/.test(home) && /Ama Mensah/.test(home));
ok("private notes stay private", !/consider a CT scan/.test(home) && !/consider a CT scan/.test(await (await c.request.get(BASE + "/account/data")).text()));
await p.goto(BASE + "/account/assessments"); await p.locator("main a[href^='/account/assessments/']").first().click(); await p.waitForURL("**/account/assessments/*"); ok("patient sees the doctor's review", /we have booked/.test(await p.locator("main").innerText()));
await p.goto(BASE + "/account/appointments"); ok("patient sees the video link", /meet\.example\.test/.test(await p.locator("main").innerHTML()));
await p.goto(BASE + "/account/notifications"); ok("notifications arrive", /Appointment confirmed/.test(await p.locator("main").innerText()) && /reviewed your document/.test(await p.locator("main").innerText()));
await p.goto(BASE + "/account/documents"); await p.getByRole("link", { name: "MRI scan, left breast" }).click(); await p.waitForURL("**/view"); const dv = await p.locator("main").innerText();
ok("patient sees scan feedback and the marked area", /looks reassuring/.test(dv) && /Area to compare with the next scan/.test(dv)); await p.screenshot({ path: `${OUT}/patient_scan.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
// access rules
const other = await ctx(), o = await other.newPage(); await signIn(o, "clinical@example.test"); await o.waitForURL("**/two-step"); ok("a second account needs its own sign-in", true); await other.close();
const sneak = await (await ctx()).newPage(); const pe2 = `nosy${Date.now()}@example.test`;
await s.goto(rec); ok("staff without an assignment cannot open the record", !s.url().includes("/clinic/patients/") || /could not be found|404/i.test(await s.locator("body").innerText()));
ok("staff cannot download the patient's file", (await s.request.get(BASE + fileHref)).status() === 404);
await sneak.close();
// rescheduling and cancelling
await p.goto(BASE + "/account/appointments"); await p.getByRole("link", { name: "Change time" }).click(); await p.waitForURL("**replaces=*"); await p.getByText("At the doctor's clinic.").click(); await p.getByRole("button", { name: /Next available/ }).click(); await p.getByRole("button", { name: "Move my appointment" }).click(); await p.waitForURL("**booked=*");
ok("rescheduling leaves one upcoming appointment", (await p.getByRole("link", { name: "Change time" }).count()) === 1);
await p.getByText("Cancel this appointment").click(); await p.getByRole("button", { name: "Cancel appointment" }).click(); await p.getByText("No upcoming appointments").waitFor(); ok("patient cancels", true);
for (const w of [390, 320]) for (const [pg, u] of [[p, "/account"], [p, "/account/documents"], [p, "/account/appointments"], [d, "/clinic"], [d, rec.replace(BASE, "")], [d, "/clinic/schedule"], [d, "/clinic/schedule?view=day"], [d, "/clinic/schedule?view=month"], [d, "/clinic/appointments"], [d, "/clinic/availability"], [d, "/clinic/profile"], [p, "/account/notifications"], [p, "/account/profile"]]) { await pg.setViewportSize({ width: w, height: 844 }); await pg.goto(BASE + u); const ov = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 0) ok(`${u} fits ${w}`, false, ov); }
await p.setViewportSize({ width: 390, height: 844 }); await p.goto(BASE + "/account"); await p.screenshot({ path: `${OUT}/patient_phone.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
// hospital finder: typed place and device location (map data comes from the stand-in server)
const hc = await ctx({ geolocation: { latitude: 5.6037, longitude: -0.187 }, permissions: ["geolocation"] }), hp = await hc.newPage();
await hp.goto(BASE + "/hospitals"); await hp.getByLabel("Or type a town, area or address").fill("Ho"); await hp.getByRole("button", { name: "Find places" }).click(); await hp.getByText("Test Teaching Hospital").first().waitFor({ timeout: 20000 });
ok("typed place finds nearby hospitals with services", /Cancer care/.test(await hp.locator("main").innerText()) && /Emergency/.test(await hp.locator("main").innerText()));
ok("directions open Google Maps", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/.test(await hp.getByRole("link", { name: /Directions to Test Teaching Hospital/ }).getAttribute("href")));
await hp.getByRole("button", { name: "Cancer care" }).click(); ok("filter keeps cancer care only", !(await hp.getByText("Far Clinic").count()));
await hp.getByRole("button", { name: "Use my location" }).click(); await hp.getByText(/within 15 km of your location/).waitFor(); ok("device location works", true);
await hp.screenshot({ path: `${OUT}/hospitals.jpg`, type: "jpeg", quality: 70, caret: "initial", fullPage: true });
for (const w of [390, 320]) { await hp.setViewportSize({ width: w, height: 844 }); const ov = await hp.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 0) ok(`hospitals fits ${w}`, false, ov); }
await hc.close();
ok("cron refuses without the secret", (await c.request.get(BASE + "/api/cron/reminders")).status() === 401);
// closing the account: wrong password, then the wait, then a change of mind
await p.goto(BASE + "/account/profile"); await p.getByText("Close my account").last().click(); await p.getByLabel("Your password").fill("not the password"); await p.getByLabel(/I understand that everything/).check(); await p.getByRole("button", { name: "Close it in 30 days" }).click(); await p.getByText("That is not your current password").waitFor(); ok("closing an account needs the right password", true);
await p.getByLabel("Your password").fill(PW); await p.getByLabel(/I understand that everything/).check(); await p.getByRole("button", { name: "Close it in 30 days" }).click(); await p.getByText(/Your account closes on/).waitFor(); await p.getByRole("button", { name: "Keep my account" }).click(); await p.getByText(/Your account closes on/).waitFor({ state: "detached" }); ok("closing an account can be undone", true);
await p.setViewportSize({ width: 390, height: 844 }); await p.goto(BASE + "/"); await p.getByRole("button", { name: "Open menu" }).click(); await p.screenshot({ path: `${OUT}/menu.jpg`, type: "jpeg", quality: 70, caret: "initial" });
await b.close();
const real = [...new Set(errors)].filter((e) => !/404 \(Not Found\)/.test(e)); ok("no browser errors", !real.length, "\n" + real.slice(0, 8).join("\n"));
console.log(bad ? `${bad} FAILED` : "ALL PASSED"); process.exit(bad ? 1 : 0);
