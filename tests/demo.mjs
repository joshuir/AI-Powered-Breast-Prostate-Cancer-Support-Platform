// Signs in to both demo accounts on a site with NO database, the way the live test version runs, and uses every main feature.
// Pages and file addresses go to two separate servers, because the live host may run them in separate processes.
//   DATABASE_URL= npm run vercel-build
//   DATABASE_URL= npx next start -p 4211 & DATABASE_URL= npx next start -p 4212 &
//   DEMO_PATIENT=password DEMO_DOCTOR=password CHROME=/path node tests/demo.mjs
import http from "node:http";
import { chromium } from "playwright-core";
const BASE = "http://localhost:4200";
http.createServer((q, s) => { const files = /^\/(api\/|account\/data|account\/documents\/[0-9a-f-]{36}(\?|$))/.test(q.url); const up = http.request({ port: files ? 4212 : 4211, path: q.url, method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }); up.on("error", () => { s.writeHead(502); s.end(); }); q.pipe(up); }).listen(4200);
let bad = 0; const errors = []; const ok = (n, c, x = "") => { console.log(c ? "ok  " : "FAIL", n, c ? "" : x); if (!c) bad++; };
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] });
const enter = async (who, w = 1440) => { const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); p.on("console", (m) => m.type() === "error" && errors.push(p.url() + " " + m.text().slice(0, 200))); p.on("pageerror", (e) => errors.push(p.url() + " " + e.message)); await p.goto(BASE + "/sign-in"); await p.getByLabel("Email").fill(`${who}@anidaso.example`); await p.getByLabel("Password").fill(process.env[`DEMO_${who.toUpperCase()}`]); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL(who === "patient" ? "**/account" : "**/clinic"); return p; };
const text = (p) => p.locator("main").innerText(), saved = (p) => p.locator("form [role=status]").first().waitFor();

const p = await enter("patient"), d = await enter("doctor", 390);
ok("patient lands on the patient page", /Welcome, Ama/.test(await text(p)) && /My details/.test(await text(p)));
ok("doctor lands on the professional page", /Welcome, Dr Kwame Boateng/.test(await text(d)) && /Certifications/.test(await text(d)) && !/Penicillin|Amlodipine/.test(await text(d)));
for (const u of ["/clinic", "/clinic/schedule", "/clinic/appointments", "/clinic/availability", "/clinic/profile", "/staff", "/staff/people", "/clinic/patients/d0000000-0000-4000-8000-000000000005"]) { await p.goto(BASE + u); if (!p.url().endsWith("/account")) ok(`patient kept out of ${u}`, false, p.url()); }
for (const u of ["/staff", "/staff/people", "/staff/patients", "/staff/activity"]) { await d.goto(BASE + u); if (!d.url().endsWith("/clinic")) ok(`doctor kept out of ${u}`, false, d.url()); }
await d.goto(BASE + "/account/assessments"); ok("doctor sees no patient-only data", /not saved a symptom check/.test(await text(d)));
ok("each role is kept to its own area", true);
await p.goto(BASE + "/account"); await p.getByRole("status", { name: "New notifications" }).waitFor({ state: "attached" });
await p.goto(BASE + "/account/notifications"); ok("patient got an appointment reminder", /Your appointment is in/.test(await text(p)));
await d.goto(BASE + "/account/notifications"); ok("doctor got appointment reminders", /You have an appointment in/.test(await text(d)));
// book, and the doctor hears about it without reloading
await d.goto(BASE + "/clinic"); await d.waitForTimeout(1500);
await p.goto(BASE + "/specialists"); await p.getByRole("link", { name: /Kwame Boateng/ }).click(); await p.waitForURL("**/specialists/*"); await p.getByText("Online video call").click(); await p.getByRole("button", { name: /Next available/ }).click(); await p.getByLabel(/What would you like to discuss/).fill("A question about my scan"); await p.getByRole("button", { name: "Confirm booking" }).click(); await p.waitForURL("**booked=*"); ok("patient books", /Booked/.test(await text(p)));
await d.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await d.getByRole("status", { name: "New notifications" }).getByText("New appointment booked").waitFor({ timeout: 10000 }); ok("doctor is alerted on the open page", true);
await d.goto(BASE + "/clinic/appointments"); ok("booking reaches the doctor", /A question about my scan/.test(await text(d)));
// documents, on one server, opened through the page
await p.goto(BASE + "/account"); await p.getByLabel("File").setInputFiles({ name: "scan.png", mimeType: "image/png", buffer: await p.screenshot({ clip: { x: 0, y: 0, width: 200, height: 150 } }) }); await p.getByLabel("What is it?").selectOption("X-ray"); await p.getByRole("button", { name: "Upload" }).click(); await p.getByRole("link", { name: /X-ray/ }).first().waitFor(); await p.getByRole("link", { name: /X-ray/ }).first().click(); await p.waitForURL("**/view");
const drawn = (pg) => pg.waitForFunction(() => { const i = document.querySelector("main img"); return i?.complete && i.naturalWidth > 0; }, null, { timeout: 8000 }).then(() => true, () => false);
ok("an uploaded scan shows", await drawn(p));
await p.goto(BASE + "/account/documents"); await p.getByRole("link", { name: /Ultrasound/ }).click(); await p.waitForURL("**/view"); ok("the sample scan shows with feedback", (await drawn(p)) && /smooth, well-defined/.test(await text(p)));
await d.goto(BASE + "/clinic/patients/d0000000-0000-4000-8000-000000000001"); await d.getByRole("link", { name: /X-ray/ }).click(); await d.waitForURL("**/clinic/documents/*"); ok("doctor opens the new scan", await drawn(d)); await d.getByLabel("Feedback for the patient").fill("Received, thank you."); await d.getByRole("button", { name: "Send feedback" }).click(); await d.getByText("Feedback saved").waitFor(); await p.goto(BASE + "/account"); ok("feedback appears under diagnostic updates", /Received, thank you/.test(await text(p)));
// symptom check is saved to the same place
await p.goto(BASE + "/assessment"); await p.getByRole("checkbox", { name: /I understand/ }).check(); await p.getByRole("button", { name: "Continue" }).click(); await p.getByRole("button", { name: "Continue" }).click(); await p.getByLabel("Your age in years").fill("47"); await p.getByText("Female", { exact: true }).click(); await p.getByRole("button", { name: "Continue" }).click(); await p.getByText("Tiredness that does not get better with rest").click(); await p.getByRole("button", { name: "Continue" }).click(); for (const f of await p.locator("fieldset").all()) await f.getByText("More than 3 weeks").click(); await p.getByRole("button", { name: "Continue" }).click(); await p.getByText("Never smoked").click(); await p.getByRole("button", { name: "Continue" }).click(); await p.getByRole("button", { name: "See my result" }).click(); await p.locator("#urgency").waitFor({ timeout: 30000 });
ok("symptom check is saved", /Saved to your account/.test(await text(p))); await p.goto(BASE + "/account/assessments"); ok("symptom check is listed", (await p.locator("main a[href^='/account/assessments/']").count()) === 3);
// profile, reminders, health
await p.goto(BASE + "/account/profile"); await p.getByLabel("Region or town").fill("Tema"); await p.getByRole("button", { name: "Save profile" }).click(); await saved(p); await p.goto(BASE + "/account"); ok("details can be edited", /Tema/.test(await text(p)));
await d.goto(BASE + "/clinic/profile"); await d.getByLabel("About you").fill("I care for people with cancer."); await d.getByRole("button", { name: "Save profile" }).click(); await saved(d); await d.goto(BASE + "/clinic"); ok("biography can be edited", /I care for people with cancer/.test(await text(d)));
await d.goto(BASE + "/account/notifications"); await d.getByLabel("2 days").check(); await d.getByRole("button", { name: "Save reminders" }).click(); await saved(d); await d.goto(BASE + "/clinic"); ok("doctor changes reminder times", /2 days, 24 hours and 1 hour/.test(await text(d)));
await d.goto(BASE + "/clinic/availability"); await d.getByRole("checkbox", { name: "Sunday" }).check(); await d.getByRole("button", { name: "Save opening hours" }).click(); await saved(d); ok("doctor changes availability", true);
await p.goto(BASE + "/account/appointments"); const n = await p.getByRole("link", { name: "Change time" }).count(); await p.getByText("Cancel this appointment").first().click(); await p.getByRole("button", { name: "Cancel appointment" }).first().click(); await p.waitForFunction((k) => [...document.querySelectorAll("a")].filter((a) => a.textContent === "Change time").length === k - 1, n); ok("patient cancels", true);
// visitors
const v = await (await b.newContext()).newPage(); await v.goto(BASE + "/specialists"); ok("demo doctors are hidden from the public", !/Boateng/.test(await v.locator("main").innerText()));
await v.goto(BASE + "/specialists/d0000000-0000-4000-8000-000000000002"); ok("demo doctor's page is not public", !/Boateng/.test(await v.locator("body").innerText()));
await v.goto(BASE + "/register"); ok("sign-up stays closed without a database", /New accounts open soon/.test(await v.locator("main").innerText()));
await v.context().addCookies([{ name: "session", value: "demo.d0000000-0000-4000-8000-000000000001." + (Date.now() + 1e7) + ".forged", url: BASE }]); await v.goto(BASE + "/account"); ok("a forged pass is refused", v.url().endsWith("/sign-in"));
await d.getByRole("button", { name: "Sign out" }).click(); await d.waitForURL(BASE + "/"); await d.goto(BASE + "/clinic"); ok("signing out works", d.url().endsWith("/sign-in"));
ok("no browser errors", !errors.filter((e) => !/404/.test(e)).length, errors.join("\n"));
await b.close(); console.log(bad ? `${bad} FAILED` : "ALL PASSED"); process.exit(bad ? 1 : 0);
