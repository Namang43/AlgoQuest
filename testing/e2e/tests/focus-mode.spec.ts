import { test, expect } from "../fixtures/auth";

const COHORT_SLUG = process.env.TEST_COHORT_SLUG || "system-design";
const API_BASE = process.env.API_BASE_URL || "http://localhost:8000";

// Helper: get curriculum and return the first lesson's id
async function getFirstLessonId(
  request: import("@playwright/test").APIRequestContext,
  token: string
) {
  const res = await request.get(`${API_BASE}/api/curriculum/${COHORT_SLUG}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return (
    data?.modules?.flatMap((m: { lessons: { id: number }[] }) => m.lessons)?.[0]?.id ?? null
  );
}

async function enterFocusMode(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Focus Mode" }).click();
  await expect(
    page.getByRole("heading", { name: "Start Focus Session" })
  ).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: /start focus session/i }).click();
}

test.describe("Course player — focus mode", () => {
  test("entering focus mode hides the top navigation and shows the exit control", async ({
    page,
    request,
    authToken,
  }) => {
    const lessonId = await getFirstLessonId(request, authToken);
    expect(lessonId, "No lesson — run: python manage.py create_test_user").toBeTruthy();

    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?lesson=${lessonId}`);
    await expect(page).not.toHaveURL(/signin/);
    await expect(page.getByRole("link", { name: /back to hub/i })).toBeVisible({
      timeout: 12000,
    });

    await enterFocusMode(page);

    await expect(page.getByRole("link", { name: /back to hub/i })).not.toBeVisible({
      timeout: 8000,
    });
    await expect(page.getByRole("button", { name: "Exit focus mode" })).toBeVisible({
      timeout: 8000,
    });
  });

  test("exiting focus mode restores the top navigation", async ({ page, request, authToken }) => {
    const lessonId = await getFirstLessonId(request, authToken);
    expect(lessonId, "No lesson — run: python manage.py create_test_user").toBeTruthy();

    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?lesson=${lessonId}`);
    await expect(page).not.toHaveURL(/signin/);

    await enterFocusMode(page);
    await expect(page.getByRole("button", { name: "Exit focus mode" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "Exit focus mode" }).click();

    await expect(page.getByRole("link", { name: /back to hub/i })).toBeVisible({
      timeout: 8000,
    });
    await expect(page.getByRole("button", { name: "Exit focus mode" })).not.toBeVisible({
      timeout: 8000,
    });
  });
});
