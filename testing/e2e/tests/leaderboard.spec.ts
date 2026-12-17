import { test, expect } from "../fixtures/auth";

const COHORT_SLUG = process.env.TEST_COHORT_SLUG || "system-design";
const API_BASE = process.env.API_BASE_URL || "http://localhost:8000";

test.describe("Leaderboard — enrolled user", () => {
  test("leaderboard page loads without redirecting to signin", async ({ page }) => {
    await page.goto(`/cohort/${COHORT_SLUG}/leaderboard`);
    await expect(page).not.toHaveURL(/signin/);
    await expect(page.locator("body")).not.toBeEmpty();
    await expect(page.getByText("Leaderboard", { exact: true }).first()).toBeVisible({
      timeout: 12000,
    });
  });

  test("current user's leaderboard entry is present in the API response", async ({
    request,
    authToken,
  }) => {
    const res = await request.get(
      `${API_BASE}/api/cohorts/${COHORT_SLUG}/leaderboard?page=1&per_page=50`,
      { headers: { Authorization: `Bearer ${authToken}` } }
    );
    expect(res.status()).toBeLessThan(500);
    expect(res.ok()).toBeTruthy();

    const data = await res.json();
    expect(data).toHaveProperty("totalMembers");

    const combined = [...(data.podium ?? []), ...(data.entries ?? [])];
    const foundInLists = combined.some((e: { isCurrentUser: boolean }) => e.isCurrentUser);

    expect(
      data.currentUserEntry !== null || foundInLists,
      "Expected the seeded user's entry to appear as currentUserEntry or within podium/entries"
    ).toBeTruthy();
  });
});

test.describe("Leaderboard — unenrolled user", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("unauthenticated user is blocked from the leaderboard page", async ({ page }) => {
    await page.goto(`/cohort/${COHORT_SLUG}/leaderboard`);
    await expect(page).toHaveURL(/signin|cohort\/[^/]+$/, { timeout: 10000 });
  });
});
