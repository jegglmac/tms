import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";

test("production CSS and synthetic dispatch desktop/mobile evidence", async ({ browser }) => {
  test.skip(process.env.TMS_VISUAL_DISPOSABLE !== "1", "Opt-in screenshot verification runs in its own disposable workflow");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.TMS_TEST_SUPABASE_SERVICE_KEY;
  if (process.env.TMS_VISUAL_DISPOSABLE !== "1" || url !== "http://127.0.0.1:54321" || !key || !secret) throw new Error("Disposable visual runner required");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, secret, options);
  const client = createClient(url, key, options);
  const company = randomUUID(); const email = `preview-${company}@example.test`; const password = randomUUID();
  const user = await admin.auth.admin.createUser({ email, password, email_confirm: true }); expect(user.error).toBeNull();
  const actor = user.data.user!.id;
  expect((await admin.from("companies").insert({ id: company, slug: `preview-${company}`, name: "Keystone Preview Carrier — Synthetic" })).error).toBeNull();
  expect((await admin.from("users").insert({ id: actor, display_name: "Preview Dispatcher" })).error).toBeNull();
  expect((await admin.from("memberships").insert({ company_id: company, user_id: actor, role: "dispatcher" })).error).toBeNull();
  expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
  const driver = randomUUID(); const vehicle = randomUUID();
  for (const [kind, id, data] of [["drivers", driver, { display_name: "Jordan Example", relationship: "employee" }],
    ["vehicles", vehicle, { unit_number: "PREVIEW-101", equipment_type: "box_truck", operating_status: "in_service" }]] as const) {
    expect((await client.rpc("tms_save_roster", { p_company: company, p_kind: kind, p_action: "create", p_id: id, p_version: null, p_data: data })).error).toBeNull();
  }
  const saved = await client.rpc("tms_save_load", { p_company: company, p_request: randomUUID(), p_action: "create", p_data: {
    counterparty: "Example Broker — Synthetic", reference: "VISUAL-PREVIEW", rateCents: 52500, cargo: "Synthetic palletized dry goods",
    pickupAddress: "100 Example Street, Uniontown, PA", deliveryAddress: "200 Example Avenue, Pittsburgh, PA",
    pickupStart: "2027-01-04T13:00:00Z", pickupEnd: "2027-01-04T14:00:00Z", deliveryStart: "2027-01-04T16:00:00Z", deliveryEnd: "2027-01-04T17:00:00Z",
  } }); expect(saved.error).toBeNull();
  const appEnv: NodeJS.ProcessEnv = { ...process.env, SUPABASE_URL: url };
  delete appEnv.TMS_TEST_SUPABASE_SERVICE_KEY; delete appEnv.TMS_TEST_DB_URL;
  let app: ChildProcess | undefined;
  mkdirSync("visual-evidence", { recursive: true });
  const evidence: unknown[] = [];
  try {
    app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1"], { env: appEnv, stdio: "ignore" });
    await expect.poll(async () => { try { return (await fetch("http://127.0.0.1:3000/sign-in")).status; } catch { return 0; } }, { timeout: 30000 }).toBe(200);
    for (const [name, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844]] as const) {
      const context = await browser.newContext({ viewport: { width, height }, isMobile: name === "mobile", hasTouch: name === "mobile", serviceWorkers: "block" });
      // Block every browser request outside the isolated Next process. No external
      // map/geolocation/provider calls or retained database URLs are permitted.
      await context.route("**/*", route => new URL(route.request().url()).origin === "http://127.0.0.1:3000" ? route.continue() : route.abort());
      const page = await context.newPage(); const errors: string[] = [];
      page.on("pageerror", () => errors.push("pageerror"));
      page.on("console", msg => { if (msg.type() === "error") errors.push("console_error"); });
      await page.goto("http://127.0.0.1:3000/sign-in");
      await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Dispatch Center" })).toBeVisible();
      await page.screenshot({ path: `visual-evidence/${name}-dispatch.png`, fullPage: true });
      await page.goto(`http://127.0.0.1:3000/dispatch/${company}/${saved.data}`);
      if (name === "desktop") {
        await page.getByLabel("Assigned driver", { exact: true }).selectOption(driver);
        await page.getByLabel("Assigned vehicle", { exact: true }).selectOption(vehicle);
        await page.getByRole("button", { name: "Save assignments", exact: true }).click();
      }
      await expect(page.getByTestId("current-assignment")).toContainText("Jordan Example");
      const form = page.getByRole("form", { name: "Load assignment" });
      await expect(form).toBeVisible();
      const style = await form.evaluate(el => ({ display: getComputedStyle(el).display, columns: getComputedStyle(el).gridTemplateColumns.split(" ").length,
        padding: parseFloat(getComputedStyle(el).paddingLeft), overflow: document.documentElement.scrollWidth > innerWidth }));
      expect(style.display).toBe("grid"); expect(style.columns).toBe(name === "desktop" ? 2 : 1); expect(style.padding).toBeGreaterThanOrEqual(16); expect(style.overflow).toBe(false);
      const sheets = await page.locator('link[rel="stylesheet"]').evaluateAll(nodes => nodes.map(n => (n as HTMLLinkElement).href));
      expect(sheets.length).toBeGreaterThan(0);
      let css = "";
      for (const asset of sheets) { expect(new URL(asset).origin).toBe("http://127.0.0.1:3000"); const response = await page.request.get(asset); expect(response.status()).toBe(200); css += await response.text(); }
      expect(css).not.toMatch(/@tailwind\b/); expect(css).toContain(".grid"); expect(css).toContain(".h-6"); expect(css).toContain(".w-6");
      await page.screenshot({ path: `visual-evidence/${name}-load.png`, fullPage: true });
      await form.screenshot({ path: `visual-evidence/${name}-assignment.png` });
      // Actual application icons live on the explicitly labelled legacy demo page.
      await page.goto("http://127.0.0.1:3000/demo/shipments");
      await expect(page.getByText("Demonstration data")).toBeVisible();
      const icons = page.locator('svg.h-6.w-6'); expect(await icons.count()).toBeGreaterThan(0);
      const sizes = await icons.evaluateAll(nodes => nodes.map(node => ({ width: parseFloat(getComputedStyle(node).width), height: parseFloat(getComputedStyle(node).height) })));
      for (const size of sizes) { expect(size.width).toBe(24); expect(size.height).toBe(24); }
      await page.screenshot({ path: `visual-evidence/${name}-demo-icons.png`, fullPage: true });
      evidence.push({ viewport: name, width, height, assignmentStyle: style, computedIconSizes: sizes, errors });
      expect(errors).toEqual([]);
      await context.close();
    }
  } finally {
    writeFileSync("visual-evidence/styling-results.json", JSON.stringify(evidence, null, 2));
    writeFileSync("visual-evidence/README.txt", "Actual Chromium screenshots of the production build with disposable synthetic records. Dispatch/load images are the live database-backed interface. Demo-icons images are explicitly legacy demonstration UI. No live server remains after CI cleanup; credentials are intentionally not exported. Download this artifact from the GitHub Actions run to inspect images locally.\n");
    if (app && app.exitCode === null && app.signalCode === null) { const exited = once(app, "exit"); const timer = setTimeout(() => app?.kill("SIGKILL"), 5000); app.kill("SIGTERM"); await exited; clearTimeout(timer); }
  }
});
