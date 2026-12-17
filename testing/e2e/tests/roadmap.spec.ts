import { test, expect } from "../fixtures/auth";

const COHORT_SLUG = process.env.TEST_COHORT_SLUG || "system-design";
const API_BASE = process.env.API_BASE_URL || "http://localhost:8000";

async function getCurriculum(
  request: import("@playwright/test").APIRequestContext,
  token: string
) {
  const res = await request.get(`${API_BASE}/api/curriculum/${COHORT_SLUG}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// The roadmap view has no summary header of its own, and the details panel
// auto-selects the learner's current module on load (there's no blank
// "pick a module" state to rely on when a current module exists, which is
// always true for the seeded cohort) — so "Module Progress" (only rendered
// once a module with lessons is selected) is the reliable proof the roadmap
// view, not the lesson view, is showing.
const MODULE_PROGRESS_LABEL = "Module Progress";

test.describe("Roadmap — enrolled user", () => {
  test("curriculum page renders the roadmap view via ?view=roadmap", async ({ page }) => {
    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?view=roadmap`);
    await expect(page).not.toHaveURL(/signin/);
    await expect(page.getByText(MODULE_PROGRESS_LABEL)).toBeVisible({ timeout: 12000 });
  });

  test("Roadmap tab switches between the lesson view and the roadmap view", async ({ page }) => {
    await page.goto(`/cohort/${COHORT_SLUG}/curriculum`);
    await expect(page).not.toHaveURL(/signin/);

    await page.getByRole("button", { name: "Roadmap" }).click();
    await expect(page.getByText(MODULE_PROGRESS_LABEL)).toBeVisible({ timeout: 12000 });

    await page.getByRole("button", { name: "Course" }).click();
    await expect(page.getByText(MODULE_PROGRESS_LABEL)).not.toBeVisible({ timeout: 8000 });
  });

  test("selecting a module then a lesson from the roadmap jumps into that lesson", async ({
    page,
    request,
    authToken,
  }) => {
    const data = await getCurriculum(request, authToken);
    const modules = data?.modules ?? [];
    expect(
      modules.length,
      "No modules — run: python manage.py create_test_user"
    ).toBeGreaterThan(0);

    const targetModule =
      modules.find((m: { lessons: unknown[] }) => m.lessons?.length > 0) ?? modules[0];
    const targetLesson = targetModule?.lessons?.[0];
    expect(targetLesson, "Selected module has no lessons").toBeTruthy();

    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?view=roadmap`);
    await expect(page.getByText(MODULE_PROGRESS_LABEL)).toBeVisible({ timeout: 12000 });

    // Scope to <main> — the desktop Sidebar also renders module titles as
    // section-toggle buttons, so an unscoped lookup would be ambiguous.
    // The roadmap node's own button has no visible text — its accessible
    // name is "<title> — <status label>" (title + a separate sibling <h3>
    // holds the visible title) — so match on the title as a prefix rather
    // than an exact name.
    const main = page.locator("main");
    await main
      .getByRole("button", { name: new RegExp(`^${escapeRegExp(targetModule.title)}`) })
      .first()
      .click();

    // The current module is auto-selected on load, so clicking its own node
    // again should keep its details showing rather than clearing them.
    await expect(page.getByText(MODULE_PROGRESS_LABEL)).toBeVisible({ timeout: 8000 });

    await main
      .getByRole("button", { name: targetLesson.title, exact: true })
      .click({ timeout: 8000 });

    // Selecting a lesson switches the page back to the lesson view.
    await expect(page).not.toHaveURL(/signin/);
    await expect(page.getByText(MODULE_PROGRESS_LABEL)).not.toBeVisible({ timeout: 10000 });
    await expect(page.locator("body")).not.toBeEmpty();
  });
});

test.describe("Roadmap — unenrolled user", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("unauthenticated user is blocked from the roadmap view", async ({ page }) => {
    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?view=roadmap`);
    await expect(page).toHaveURL(/signin|cohort\/[^/]+$/, { timeout: 10000 });
  });
});
