// Walks through the assistant, messages, video visits, scans, large uploads, content editing, research papers and the layout of every page.
// Uses the demo accounts on a site with NO database (build and start as in tests/demo.mjs, one server is enough).
//   BASE=http://localhost:4211 DEMO_PATIENT=.. DEMO_DOCTOR=.. DEMO_MANAGER=.. CHROME=/path node tests/complete.mjs
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const BASE = process.env.BASE ?? "http://localhost:4211", SHOTS = process.env.SHOTS, ONLY = process.env.ONLY?.split(",");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0; const errors = [], ok = (n, c, x = "") => { console.log(c ? "ok  " : "FAIL", n, c ? "" : String(x).slice(0, 400)); if (!c) bad++; };
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--disable-features=WebRtcHideLocalIpsWithMdns", ...(process.env.PROXY ? [`--proxy-server=${process.env.PROXY}`] : [])] });
const open = async (w = 1440, h = 900) => { const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ["camera", "microphone"], ignoreHTTPSErrors: Boolean(process.env.PROXY) }), p = await c.newPage(); p.on("console", (m) => m.type() === "error" && errors.push(p.url() + " " + m.text().slice(0, 300))); p.on("pageerror", (e) => errors.push(p.url() + " " + e.message)); return p; };
const enter = async (who, w, h) => { const p = await open(w, h); await p.goto(BASE + "/sign-in"); await p.getByLabel("Email").fill(`${who}@anidaso.example`); await p.getByLabel("Password").fill(process.env[`DEMO_${who.toUpperCase()}`]); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(/\/(account|clinic|staff)$/); return p; };
const main = (p) => p.locator("main").innerText(), shot = (p, n, o = {}) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png`, ...o });
const part = async (n, f) => { if (ONLY && !ONLY.includes(n)) return; try { await f(); } catch (e) { ok(`${n} finished`, false, e.message); } };
const p = await enter("patient", 390, 844), d = await enter("doctor"), m = await enter("manager");

await part("assistant", async () => {
  const v = await open(390, 844); await v.goto(BASE + "/");
  await v.getByRole("button", { name: "Ask", exact: true }).click(); const box = v.getByRole("dialog", { name: "Ask about cancer" });
  const say = async (q) => { await box.getByLabel("Your question").fill(q); await box.getByRole("button", { name: "Send" }).click(); await box.getByText("Looking through our pages").waitFor({ state: "detached" }); await v.waitForTimeout(400); return (await box.getByRole("log").innerText()).split(q).pop(); };
  ok("assistant answers with sources", /jaundice/i.test(await say("What are the symptoms of liver cancer?")) && (await box.getByText(/^Sources \(/).count()) > 0); await shot(v, "assistant-phone");
  ok("assistant follows up", /transplant|Surgery/i.test(await say("How is it treated?")));
  ok("assistant sends danger signs to 112", /Get help now[\s\S]*112/.test(await say("I am coughing up lots of blood"))); ok("112 can be tapped", await box.getByRole("link", { name: "Call 112" }).last().isVisible());
  ok("assistant refuses a verdict", /cannot tell you that/.test(await say("Do I have breast cancer?"))); await shot(v, "assistant-phone-2");
  await v.keyboard.press("Escape"); ok("Escape closes the assistant and returns focus", await v.getByRole("button", { name: "Ask", exact: true }).evaluate((e) => e === document.activeElement));
  await v.evaluate(() => scrollTo(0, 2500)); await v.waitForTimeout(500); const [x, y] = await Promise.all([v.getByRole("button", { name: "Back to top" }).boundingBox(), v.getByRole("button", { name: "Ask", exact: true }).boundingBox()]); ok("back to top and Ask do not overlap", x.y + x.height <= y.y, JSON.stringify([x, y])); await shot(v, "buttons-phone");
  await v.getByRole("button", { name: "Back to top" }).click(); await v.waitForFunction(() => scrollY < 5); ok("back to top works", true);
  // a patient can hand the question to the care team
  await p.goto(BASE + "/assistant"); await p.getByLabel("Your question").fill("Can I speak to a doctor?"); await p.keyboard.press("Enter"); await p.getByRole("button", { name: "Message my care team" }).click(); await p.waitForURL("**/account/messages**"); ok("question is handed to the care team", true);
  await v.context().close();
});

await part("messages", async () => {
  const AMA = "d0000000-0000-4000-8000-000000000001", KWAME = "d0000000-0000-4000-8000-000000000002";
  await d.goto(BASE + "/clinic"); ok("doctor sees unread messages on the dashboard", /Yaw Darko\s*1 new/.test(await main(d))); await shot(d, "clinic-home", { fullPage: true });
  await d.goto(`${BASE}/clinic/messages?with=${AMA}`);
  await p.goto(`${BASE}/account/messages?with=${KWAME}`); await p.getByLabel(/^Message to/).fill("Is it safe to travel next week?"); await p.getByLabel("Attach a document").selectOption({ index: 1 }); await p.getByRole("button", { name: /Send/ }).click(); await p.getByText("Is it safe to travel next week?").last().waitFor(); await shot(p, "messages-phone");
  await d.getByText("Is it safe to travel next week?").waitFor({ timeout: 15000 }); ok("the doctor sees a new message without reloading", true); await shot(d, "messages-desktop");
  await d.getByLabel(/^Message to/).fill("Yes, that is fine."); await d.getByRole("button", { name: /Send/ }).click(); await p.getByText("Yes, that is fine.").waitFor({ timeout: 15000 }); ok("the reply arrives", true);
  await d.goto(`${BASE}/clinic/messages?with=d0000000-0000-4000-8000-000000000099`); ok("a stranger cannot be written to", !(await d.getByLabel(/^Message to/).count()));
});

await part("video", async () => {
  await p.goto(BASE + "/account/appointments"); await p.getByRole("link", { name: "Join the video visit" }).first().click(); await p.waitForURL("**/visit/*"); const url = p.url();
  await p.getByRole("button", { name: "Join the visit" }).click(); await p.getByText(/Waiting|waiting/).first().waitFor(); await d.goto(url); await d.getByRole("button", { name: "Join the visit" }).click();
  const live = (x) => x.waitForFunction(() => { const v = document.querySelector("video"); return v && v.srcObject && v.videoWidth > 0 && v.currentTime > 0.5; }, null, { timeout: 30000 }).then(() => true, () => false);
  ok("patient sees the doctor", await live(p)); ok("doctor sees the patient", await live(d)); await shot(d, "video-desktop"); await shot(p, "video-phone");
  await p.getByRole("button", { name: "Turn camera off" }).click(); await d.getByText(/has their camera off/).waitFor({ timeout: 9000 }); ok("camera off is shown to the other side", true);
  await p.getByRole("button", { name: "Leave the visit" }).click(); await p.waitForURL(/account\/appointments/); await d.getByText(/left/).first().waitFor({ timeout: 15000 }); ok("leaving is shown to the other side", true);
  await d.getByRole("button", { name: "Leave the visit" }).click(); await d.waitForURL(/clinic/);
  const y = await open(); await y.goto(url); ok("a visitor cannot open the room", /sign-in/.test(y.url())); await y.context().close();
});

await part("scans", async () => {
  await d.goto(BASE + "/clinic#scans"); ok("scans waiting are listed", /Scans waiting for feedback[\s\S]*MRI scan, practice shapes/.test(await main(d)));
  await d.getByRole("link", { name: /MRI scan, practice shapes/ }).first().click(); await d.waitForURL("**/clinic/documents/*");
  const slice = d.getByLabel(/^Slice/), pic = d.locator("canvas").first(); await slice.waitFor({ timeout: 15000 }); await d.waitForTimeout(600); const lit = () => pic.evaluate((c) => { const g = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0, s = 0; for (let i = 0; i < g.length; i += 400) { n++; s += g[i]; } return s / n; });
  const a = await lit(); ok("the scan is drawn", a > 8, a); await shot(d, "scan-desktop"); await slice.fill("10"); await d.waitForTimeout(500); ok("slices can be stepped through", /11 of 20/.test(await main(d)) && Math.abs((await lit()) - a) > 0.05);
  await d.getByRole("button", { name: "Invert" }).click(); await d.waitForTimeout(300); ok("invert works", Math.abs((await lit()) - a) > 5); await d.getByRole("button", { name: "Zoom in" }).click();
  // a large file goes up in pieces
  const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(7_500_000, 32), Buffer.from("\n%%EOF")]);
  await p.goto(BASE + "/account/documents"); await p.getByLabel("File", { exact: true }).setInputFiles({ name: "large-report.pdf", mimeType: "application/pdf", buffer: big }); await p.getByLabel("What is it?").selectOption("Pathology report"); await p.getByRole("button", { name: "Upload" }).click(); await p.getByText("Uploaded large-report.pdf").waitFor({ timeout: 60000 });
  await p.goto(BASE + "/account/documents"); const href = await p.getByRole("link", { name: /Pathology report/ }).first().getAttribute("href"), size = await p.evaluate(async (u) => (await (await fetch(u)).arrayBuffer()).byteLength, href.replace("/view", "")); ok("a 7.5 MB file comes back whole", size === big.length, size);
  await p.getByLabel("File", { exact: true }).setInputFiles({ name: "program.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not a pdf") }); await p.getByLabel("What is it?").selectOption("Other"); await p.getByRole("button", { name: "Upload" }).click(); await p.getByText(/0 of 1 uploaded/).waitFor(); ok("a disguised file is refused", true);
  await p.goto(BASE + "/account/documents"); await p.getByRole("link", { name: /MRI scan, practice shapes/ }).first().click(); await p.getByLabel(/^Slice/).waitFor({ timeout: 15000 }); await shot(p, "scan-phone"); ok("the patient can view the scan on a phone", true);
});

await part("content", async () => {
  await m.goto(BASE + "/staff"); ok("manager lands on the overview", /Encyclopaedia pages waiting for review: \d+/.test(await main(m))); await shot(m, "staff-home");
  await m.goto(BASE + "/staff/content"); ok("30 cancers can be managed", (await main(m)).includes("34")); await shot(m, "content-list");
  await m.getByRole("link", { name: "Liver cancer", exact: true }).click(); await m.waitForURL("**/article/liver-cancer"); await m.getByLabel("Summary").fill("Edited in the walk. Cancer that starts in the liver."); await m.getByLabel("What did you change?").fill("Test change"); await shot(m, "content-editor", { fullPage: true }); await m.getByRole("button", { name: "Save changes" }).click(); await m.getByText("Saved. The website shows it now.").waitFor();
  const v = await open(); await v.goto(BASE + "/knowledge/liver-cancer"); ok("an edit shows on the public page", /Edited in the walk/.test(await main(v)));
  await m.goto(BASE + "/staff/content/article/liver-cancer"); await m.getByRole("button", { name: "Bring this version back" }).first().click(); await m.getByText("The earlier version is back").waitFor(); await v.goto(BASE + "/knowledge/liver-cancer"); ok("an earlier version can be brought back", !/Edited in the walk/.test(await main(v)));
  await m.goto(BASE + "/staff/content/term/new"); await m.getByLabel("Word", { exact: true }).fill("Walkword"); await m.getByRole("button", { name: "Publish" }).click(); await m.getByText("Please check the marked answers.").waitFor(); ok("missing answers are marked", (await m.locator("[aria-invalid=true]").count()) >= 2);
  await m.getByLabel("Meaning in plain words").fill("A word added in the walk."); await m.getByLabel("Group").fill("Treatment"); await m.getByLabel("Source of the meaning").selectOption({ index: 1 }); await m.getByRole("button", { name: "Publish" }).click(); await m.waitForURL("**/term/walkword**"); await v.goto(BASE + "/dictionary/walkword"); ok("a new word is public at once", /added in the walk/.test(await main(v)));
  await m.goto(BASE + "/staff/content?kind=term&q=walkword"); await m.getByRole("button", { name: /^Hide/ }).click(); await m.getByText("Hidden", { exact: true }).last().waitFor(); const gone = await v.goto(BASE + "/dictionary/walkword"); ok("a hidden word is gone", gone.status() === 404);
  await m.goto(BASE + "/staff/content/website"); await m.getByLabel("Announcement").fill("Free breast checks on Saturday"); await m.getByRole("button", { name: "Save" }).click(); await m.getByText("Saved. The website shows it now.").waitFor(); await v.goto(BASE + "/"); ok("an announcement shows on the site", await v.getByText("Free breast checks on Saturday").isVisible()); await shot(v, "home-desktop"); await m.getByLabel("Announcement").fill(""); await m.getByRole("button", { name: "Save" }).click(); await m.waitForTimeout(800);
  await m.goto(BASE + "/staff/content?kind=topic"); await m.getByRole("button", { name: /^Approve/ }).first().click(); await m.getByText(/Approved by Naa Lamptey/).first().waitFor(); ok("a guide can be approved", true);
  await m.goto(BASE + "/staff/content/freshness"); ok("source checks have a page", /sources checked/.test(await main(m))); await shot(m, "freshness");
  await m.goto(BASE + "/clinic/patients/d0000000-0000-4000-8000-000000000001"); ok("the manager cannot open medical records", !/Penicillin|Amlodipine/.test(await m.locator("body").innerText())); await m.goto(BASE + "/account/documents/d0000000-0000-4000-8000-000000000301"); ok("nor a patient's file", !/image/.test((await m.request.get(BASE + "/account/documents/d0000000-0000-4000-8000-000000000301")).headers()["content-type"] ?? ""));
  await v.context().close();
});

await part("search", async () => {
  const v = await open(); await v.goto(BASE + "/search"); await v.getByRole("searchbox", { name: "Search", exact: true }).fill("my eyes and skin have turned yellow"); await v.locator("main").getByRole("button", { name: "Search", exact: true }).click(); await v.getByText(/results/).first().waitFor(); ok("search understands everyday words", /Pancreatic cancer|Liver cancer/.test((await main(v)).slice(0, 1500)));
  await v.getByRole("button", { name: "Show research papers" }).click(); await v.waitForTimeout(6000); const t = await main(v); ok("research papers load, or say why not", /Cited|Free to read|not answering|No papers/.test(t)); console.log("     papers:", /not answering/.test(t) ? "database not reachable from here" : "loaded"); await shot(v, "search");
  await d.goto(BASE + "/search"); await d.getByRole("searchbox", { name: "Search", exact: true }).fill("Ama"); await d.locator("main").getByRole("button", { name: "Search", exact: true }).click(); await d.getByText("My records").first().waitFor(); ok("a doctor finds their patient by name", true);
  await v.goto(BASE + "/"); await v.locator("header").getByRole("link", { name: "Hospitals" }).click(); await v.waitForURL("**/hospitals"); const map = v.locator("iframe"); if (await map.count()) ok("the map is allowed after a link click", !errors.some((e) => /frame-src/.test(e)));
  await v.context().close();
});

await part("profile", async () => {
  await p.goto(BASE + "/account/profile"); await p.getByLabel("Language you prefer to speak").fill("Twi"); await p.getByLabel("Name", { exact: true }).fill("Kofi Owusu"); await p.getByLabel("How you know them").fill("Husband"); await p.getByLabel("Their phone").fill("+233 00 000 0001"); await p.getByRole("button", { name: "Save profile" }).click(); await p.getByText("Saved", { exact: true }).waitFor(); await shot(p, "profile-phone", { fullPage: true });
  await d.goto(BASE + "/clinic/patients/d0000000-0000-4000-8000-000000000001"); ok("the doctor sees the emergency contact and language", /Kofi Owusu, Husband[\s\S]*Twi/.test(await main(d))); await shot(d, "record", { fullPage: true });
  await p.goto(BASE + "/assessment"); await p.getByRole("checkbox", { name: /I understand/ }).check(); await p.getByRole("button", { name: "Continue" }).click(); await p.getByRole("button", { name: "Continue" }).click(); ok("the symptom check starts from the profile", Number(await p.getByLabel("Your age in years").inputValue()) > 40);
  await p.goto(BASE + "/account/profile"); ok("the shared demo account cannot be closed", /demo account is shared, so it cannot be closed/.test(await main(p)));
});

await part("layout", async () => {
  const ids = { a: "d0000000-0000-4000-8000-000000000001", k: "d0000000-0000-4000-8000-000000000002" };
  const pub = ["/", "/knowledge", "/knowledge/liver-cancer", "/dictionary", "/dictionary/biopsy", "/breast-cancer", "/prostate-cancer", "/breast-cancer/symptoms", "/assessment", "/assistant", "/specialists", "/hospitals", "/search", "/resources", "/about", "/how-it-works", "/professionals", "/safety", "/privacy", "/terms", "/contact", "/sign-in", "/register"];
  const mine = ["/account", "/account/appointments", "/account/messages", `/account/messages?with=${ids.k}`, "/account/documents", "/account/assessments", "/account/notifications", "/account/profile", `/specialists/${ids.k}`], clin = ["/clinic", "/clinic/schedule", "/clinic/schedule?view=week", "/clinic/schedule?view=month", "/clinic/appointments", "/clinic/messages", `/clinic/messages?with=${ids.a}`, "/clinic/availability", "/clinic/profile", `/clinic/patients/${ids.a}`, "/account"], staff = ["/staff", "/staff/content", "/staff/content?kind=topic", "/staff/content?kind=term", "/staff/content?kind=source", "/staff/content/website", "/staff/content/freshness", "/staff/content/article/liver-cancer", "/staff/people", "/staff/patients", `/staff/patients/${ids.a}`, "/staff/insights", "/staff/activity", "/account"];
  const v = await open(), sizes = [320, 390, 768, 820, 1024, 1440, 1920], wrong = []; let n = 0;
  for (const [pg, list] of [[v, pub], [p, mine], [d, clin], [m, staff]]) for (const u of list) for (const w of sizes) {
    await pg.setViewportSize({ width: w, height: 900 }); if (w === sizes[0]) { const r = await pg.goto(BASE + u); if (r.status() >= 400) wrong.push(`${u} ${r.status()}`); } await pg.waitForTimeout(60); n++;
    const f = await pg.evaluate(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push(`page is ${document.documentElement.scrollWidth} wide`); if (document.querySelectorAll("h1").length !== 1) o.push(`${document.querySelectorAll("h1").length} main headings`);
      const nameless = [...document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea")].filter((e) => e.checkVisibility() && !(e.innerText?.trim() || e.getAttribute("aria-label") || e.labels?.length || e.title || e.querySelector("[aria-label], img[alt], .sr-only"))); if (nameless.length) o.push(`no name: ${nameless[0].outerHTML.slice(0, 120)}`);
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id), twice = ids.find((x, i) => ids.indexOf(x) !== i); if (twice) o.push(`id used twice: ${twice}`); const bar = [...document.querySelectorAll("header nav a, header a.btn")].filter((e) => e.checkVisibility() && e.offsetHeight > 48); if (bar.length) o.push(`menu wraps: ${bar[0].innerText}`); if (document.querySelector("img:not([alt])")) o.push("picture without alt"); return o; });
    for (const x of f) wrong.push(`${u} at ${w}: ${x}`);
  }
  ok(`${n} page and width checks`, !wrong.length, "\n" + [...new Set(wrong)].slice(0, 40).join("\n")); await v.context().close();
});
const real = errors.filter((e) => !/404|status of 4|status of 502|ERR_|fonts\.|google\.com\/maps|maps\.google/.test(e)); ok("no browser errors", !real.length, [...new Set(real)].slice(0, 8).join("\n"));
await b.close(); console.log(bad ? `${bad} FAILED` : "ALL PASSED"); process.exit(bad ? 1 : 0);
