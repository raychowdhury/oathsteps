import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { localDay, setupProfile } from "./helpers";

async function records(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const req = indexedDB.open("oathsteps"); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
    const read = <T>(store: string) => new Promise<T[]>((resolve, reject) => { const req = db.transaction(store).objectStore(store).getAll(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
    const attempts = await read<{ questionId: string; method: string; prompted: boolean; translationShown?: boolean; translationVersion?: string }>("attempts");
    const profiles = await read<{ studyLanguage?: string; filingDate: string }>("profile");
    db.close();
    return { attempts, profile: profiles[0] };
  });
}

test("Bangla onboarding, bilingual recall, persistence, and safe switching", async ({ page }, info) => {
  await page.goto("/");
  await page.getByTestId("language-bn").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.getByTestId("bangla-preview")).toContainText("প্রিভিউ");
  await page.getByTestId("start-setup").click();
  await expect(page.getByRole("heading", { name: "কোন ভাষায় পড়তে আপনার সুবিধা হয়?" })).toBeVisible();
  await page.getByTestId("setup-next").click();
  await page.getByTestId("setup-next").click();
  await expect(page.locator(".o-err")).toContainText("আবেদন জমা দেওয়ার তারিখ লিখুন");
  await page.getByLabel("আবেদন জমা দেওয়ার তারিখ", { exact: true }).fill("2025-10-20");
  await expect(page.getByTestId("route-card")).toContainText("২০২৫ সালের নাগরিক জ্ঞান পরীক্ষা");
  await page.getByTestId("setup-next").click();
  await page.getByTestId("setup-next").click();
  await page.getByTestId("setup-next").click();
  await expect(page.getByText("বাংলা · প্রিভিউ", { exact: true })).toBeVisible();
  await page.getByTestId("setup-next").click();
  await expect(page.getByTestId("plan-fresh")).toContainText("নতুন ৫টি প্রশ্ন শিখুন");
  await expect(page.getByTestId("bangla-preview")).toBeVisible();
  await page.locator(".o-toast button").last().click();
  await page.screenshot({ path: info.outputPath("bangla-today.png"), fullPage: true, animations: "disabled" });
  await expect(page.locator(".o-page").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflow).toBe(false);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByTestId("start-bangla").click();
  await expect(page.getByTestId("q-text")).toHaveAttribute("lang", "en");
  await expect(page.getByTestId("answer-card")).toHaveCount(0);
  await expect(page.getByTestId("bangla-answers")).toHaveCount(0);
  await page.getByTestId("show-bangla").click();
  await expect(page.getByTestId("bangla-question")).toContainText("যুক্তরাষ্ট্রের সরকারব্যবস্থার ধরন কী?");
  await expect(page.getByTestId("answer-card")).toHaveCount(0);
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("bangla-answers")).toContainText("প্রজাতন্ত্র");
  await page.screenshot({ path: info.outputPath("bangla-practice.png"), fullPage: true, animations: "disabled" });
  await page.getByTestId("grade-got").click();
  await expect(page.getByTestId("q-text")).toContainText("supreme law");
  await expect(page.getByTestId("bangla-question")).toHaveCount(0);
  await page.getByTestId("reveal").click();
  await page.getByTestId("grade-got").click();
  await expect.poll(async () => (await records(page)).attempts.length).toBe(2);
  const saved = await records(page);
  expect(saved.attempts.find((a) => a.questionId === "2025-001")).toMatchObject({ method: "self-hinted", prompted: true, translationShown: true, translationVersion: "2027-01-01.2" });
  expect(saved.attempts.find((a) => a.questionId === "2025-002")).toMatchObject({ method: "self-unprompted", prompted: false, translationShown: false });

  await page.goto("/settings");
  await expect(page.getByLabel("সহায়তার ভাষা")).toHaveValue("bn");
  await page.reload();
  await expect(page.getByLabel("সহায়তার ভাষা")).toHaveValue("bn");
  await page.getByLabel("সহায়তার ভাষা").selectOption("en");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect((await records(page)).attempts).toEqual(saved.attempts);
  expect((await records(page)).profile.filingDate).toBe("2025-10-20");
});

test("old profiles keep their data, later questions are translated, and changing answers stay unanswered", async ({ page }) => {
  await setupProfile(page);
  await page.goto("/settings");
  await page.getByLabel("Help language").selectOption("bn");
  await page.goto("/practice/session?kind=single&id=2025-011");
  await expect(page.getByTestId("q-text")).toHaveAttribute("lang", "en");
  await page.getByTestId("show-bangla").click();
  await expect(page.getByTestId("bangla-question")).toContainText("প্রতিষ্ঠাকালীন কোন দলিলে");
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("bangla-answers")).toContainText("স্বাধীনতার ঘোষণাপত্র");
  // Current officeholder: the question is translated, but no Bangla answer is offered.
  await page.goto("/practice/session?kind=single&id=2025-038");
  await page.getByTestId("show-bangla").click();
  await expect(page.getByTestId("bangla-question")).toContainText("বর্তমান প্রেসিডেন্টের নাম");
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("answer-card")).toContainText("এই উত্তর বদলাতে পারে");
  await expect(page.getByTestId("bangla-answers")).toHaveCount(0);
  // The longest answer list must fit a phone.
  await page.goto("/practice/session?kind=single&id=2025-048");
  await page.getByTestId("show-bangla").click();
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("bangla-answers").getByRole("listitem")).toHaveCount(22);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => { const r = indexedDB.open("oathsteps"); r.onsuccess = () => resolve(r.result); });
    await new Promise<void>((resolve) => {
      const tx = db.transaction("profile", "readwrite"); const store = tx.objectStore("profile"); const r = store.get("local");
      r.onsuccess = () => { const p = r.result; delete p.studyLanguage; store.put(p); };
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.goto("/settings");
  await expect(page.getByLabel("Help language")).toHaveValue("en");
  expect((await records(page)).profile.filingDate).toBe("2026-01-15");
});

test("English download includes Bangla fonts and study content for a cold offline switch", async ({ page, context }) => {
  test.setTimeout(120_000);
  await setupProfile(page);
  await page.goto("/settings");
  await page.waitForFunction(() => navigator.serviceWorker?.getRegistration().then((r) => Boolean(r?.active)));
  await page.reload();
  await page.getByTestId("download-offline").click();
  await expect(page.getByText(/Saved \d+ files for offline use/)).toBeVisible({ timeout: 60_000 });
  await context.setOffline(true);
  await page.getByLabel("Help language").selectOption("bn");
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await page.goto("/practice/session?kind=bangla", { waitUntil: "domcontentloaded" });
  await page.getByTestId("show-bangla").click();
  await expect(page.getByTestId("bangla-question")).toContainText("যুক্তরাষ্ট্রের সরকারব্যবস্থার ধরন");
  await expect(page.getByTestId("q-text")).toContainText("What is the form of government");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => {
    const family = getComputedStyle(document.querySelector('[data-testid="bangla-question"]')!).fontFamily.split(",")[0];
    return document.fonts.check(`16px ${family}`, "বাংলা");
  })).toBe(true);
  await page.getByTestId("reveal").click();
  await expect(page.getByTestId("bangla-answers")).toContainText("প্রজাতন্ত্র");
  await context.setOffline(false);
});

/** Visible text and labels that are still English without being marked as English on purpose. */
async function untranslated(page: Page) {
  return page.evaluate(() => {
    const english = (t: string) => /[A-Za-z]{3}/.test(t.replace(/OathSteps|USCIS|Form N-400|N-400|Chrome|Safari|Edge|English/g, "")) && !/[\u0980-\u09FF]/.test(t);
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      const t = (n.textContent ?? "").trim();
      if (!english(t) || el.closest("script, style, option, [lang=en], [lang=es], [lang=vi], [lang=tl], next-route-announcer") || !el.checkVisibility()) continue;
      found.add(t);
    }
    for (const el of document.querySelectorAll("[aria-label], [placeholder], [title]")) {
      for (const name of ["aria-label", "placeholder", "title"]) {
        const t = el.getAttribute(name) ?? "";
        if (english(t) && !el.closest("[lang=en]")) found.add(`${name}: ${t}`);
      }
    }
    return [...found];
  });
}

test("every screen reads in Bangla, fits a phone and stays accessible", async ({ page }, info) => {
  test.setTimeout(240_000);
  await setupProfile(page, { interviewDate: localDay(6), state: "CA" });
  await page.goto("/settings");
  await page.getByLabel("Help language").selectOption("bn");
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  const problems: string[] = [];
  const check = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    // A card fading in has low contrast for a moment.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
    const size = page.viewportSize()!;
    for (const width of size.width < 600 ? [320, size.width] : [size.width]) {
      await page.setViewportSize({ width, height: size.height });
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) problems.push(`${name}: overflows at ${width}px`);
    }
    problems.push(...(await untranslated(page)).map((t) => `${name}: ${t}`));
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    problems.push(...axe.violations.map((v) => `${name}: ${v.id} ${v.nodes[0].target.join(" ")}`));
    await page.screenshot({ path: info.outputPath(`bn-${name}.png`), fullPage: true, animations: "disabled" });
  };

  // History first, so screens show results and not only their empty states.
  await page.goto("/practice/mock?kind=walkthrough");
  await check("mock-start");
  await page.getByTestId("start-mock").click();
  for (let i = 0; i < 4; i++) {
    await page.getByTestId("mock-reveal").click();
    if (i === 0) await check("mock-question");
    await page.getByTestId(i === 0 ? "mock-unsure" : "mock-correct").click();
  }
  await page.goto("/interview/writing");
  await check("writing");

  for (const [name, path] of Object.entries({
    today: "/", practice: "/practice", session: "/practice/session?kind=daily", mocks: "/practice/mock?kind=walkthrough", interview: "/interview", voice: "/interview/voice", reading: "/interview/reading",
    instructions: "/interview/instructions", n400: "/interview/n400", coach: "/interview/coach", journey: "/journey", guide: "/journey/guide", readiness: "/readiness", settings: "/settings", setup: "/setup", account: "/account", reset: "/account/reset", offline: "/offline",
  })) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await check(name);
  }
  // The legal text itself stays in English and says so.
  await page.goto("/privacy");
  await expect(page.getByTestId("legal-english-only")).toContainText("এই পাতাটি ইংরেজিতে");
  expect(problems, problems.join("\n")).toEqual([]);
});
