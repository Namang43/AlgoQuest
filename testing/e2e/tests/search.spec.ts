import { test, expect } from "../fixtures/auth";

test.describe("Global search", () => {
  test("opening search and typing a query surfaces a matching lesson", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL("/dashboard");

    // Search button lives in the sticky header, only rendered once authenticated
    const searchButton = page.getByTitle("Search (Cmd+K)");
    await expect(searchButton).toBeVisible({ timeout: 10000 });
    await searchButton.click();

    const searchInput = page.getByPlaceholder("Search lessons, notes, videos...");
    await expect(searchInput).toBeVisible({ timeout: 8000 });

    await searchInput.fill("Video");

    // The full search index is fetched lazily when the modal opens, then
    // filtered client-side as the query changes — no debounce to wait on,
    // just the initial fetch. Scope to the modal overlay itself: the same
    // lesson title can also appear in the dashboard's Recently Viewed
    // section underneath the modal, which would make an unscoped lookup
    // ambiguous.
    const modal = page.locator("div.fixed.inset-0");
    await expect(modal.getByText("[E2E] Test Video Lesson")).toBeVisible({ timeout: 15000 });
  });

  test("a query with no matches shows the empty state", async ({ page }) => {
    await page.goto("/dashboard");

    const searchButton = page.getByTitle("Search (Cmd+K)");
    await expect(searchButton).toBeVisible({ timeout: 10000 });
    await searchButton.click();

    const searchInput = page.getByPlaceholder("Search lessons, notes, videos...");
    await expect(searchInput).toBeVisible({ timeout: 8000 });

    await searchInput.fill("zzzznonexistentquery12345");

    await expect(page.getByText(/No results found/i)).toBeVisible({ timeout: 15000 });
  });

  test("closing search with Escape hides the modal", async ({ page }) => {
    await page.goto("/dashboard");

    const searchButton = page.getByTitle("Search (Cmd+K)");
    await expect(searchButton).toBeVisible({ timeout: 10000 });
    await searchButton.click();

    const searchInput = page.getByPlaceholder("Search lessons, notes, videos...");
    await expect(searchInput).toBeVisible({ timeout: 8000 });

    await page.keyboard.press("Escape");
    await expect(searchInput).toBeHidden({ timeout: 8000 });
  });
});
