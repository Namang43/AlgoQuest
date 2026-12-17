import { test, expect } from "../fixtures/auth";

const COHORT_SLUG = process.env.TEST_COHORT_SLUG || "system-design";
const API_BASE = process.env.API_BASE_URL || "http://localhost:8000";

// Helper: get curriculum and return first lesson of a given type
async function getLessonByType(
  request: import("@playwright/test").APIRequestContext,
  token: string,
  type: string
) {
  const res = await request.get(`${API_BASE}/api/curriculum/${COHORT_SLUG}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return data?.modules
    ?.flatMap((m: { lessons: { lessonType: string; id: number; title: string }[] }) => m.lessons)
    ?.find((l: { lessonType: string }) => l.lessonType === type) ?? null;
}

test.describe("Recently viewed lessons", () => {
  test("recording a lesson view surfaces it on the dashboard", async ({ page, request, authToken }) => {
    const lesson = await getLessonByType(request, authToken, "video");
    expect(lesson, "No video lesson — run: python manage.py create_test_user").toBeTruthy();

    // POST /api/progress/recent-lessons records the view
    const res = await request.post(`${API_BASE}/api/progress/recent-lessons`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: { lessonId: lesson.id, cohortSlug: COHORT_SLUG },
    });
    expect(res.status()).toBeLessThan(300);

    await page.goto("/dashboard");

    await expect(page.getByText("Recently Viewed")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(lesson.title)).toBeVisible({ timeout: 15000 });
  });

  test("recent-lessons API reflects the recorded view", async ({ request, authToken }) => {
    const lesson = await getLessonByType(request, authToken, "video");
    expect(lesson, "No video lesson — run: python manage.py create_test_user").toBeTruthy();

    await request.post(`${API_BASE}/api/progress/recent-lessons`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: { lessonId: lesson.id, cohortSlug: COHORT_SLUG },
    });

    const getRes = await request.get(`${API_BASE}/api/progress/recent-lessons`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(getRes.status()).toBeLessThan(300);

    const data = await getRes.json();
    const match = data.find((r: { lessonId: number }) => r.lessonId === lesson.id);
    expect(match, "Recorded lesson not found in recent-lessons response").toBeTruthy();
    expect(match.lessonTitle).toBe(lesson.title);
    expect(match.cohortSlug).toBe(COHORT_SLUG);
  });
});
