import { test, expect } from "../fixtures/auth";

const COHORT_SLUG = process.env.TEST_COHORT_SLUG || "system-design";
const API_BASE = process.env.API_BASE_URL || "http://localhost:8000";

// Helper: get curriculum and return the first lesson found
async function getFirstLesson(
  request: import("@playwright/test").APIRequestContext,
  token: string
) {
  const res = await request.get(`${API_BASE}/api/curriculum/${COHORT_SLUG}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return data?.modules?.flatMap((m: { lessons: { id: number }[] }) => m.lessons)?.[0] ?? null;
}

const MOCK_FLASHCARDS = [
  { id: 1001, front: "What is a load balancer?", back: "Distributes incoming traffic across servers.\n- Improves availability\n- Reduces latency\n- Supports health checks", order: 0 },
  { id: 1002, front: "What is database sharding?", back: "Splits a dataset across multiple databases.\n- Improves horizontal scalability\n- Requires a shard key\n- Adds query complexity", order: 1 },
  { id: 1003, front: "What is a CDN?", back: "A network of edge servers that cache content near users.\n- Reduces latency\n- Offloads the origin server\n- Improves reliability", order: 2 },
  { id: 1004, front: "What is a hash table?", back: "A key-value data structure with fast lookups.\n- O(1) average time complexity\n- Uses a hash function\n- Handles collisions via chaining", order: 3 },
  { id: 1005, front: "What is eventual consistency?", back: "A consistency model used in distributed systems.\n- Updates propagate over time\n- Reads may be stale temporarily\n- Enables higher availability", order: 4 },
];

test.describe("AI Flashcards", () => {
  test("generating flashcards mocks the AI call and renders the response", async ({ page, request, authToken }) => {
    const lesson = await getFirstLesson(request, authToken);
    expect(lesson, "No lesson found — run: python manage.py create_test_user").toBeTruthy();

    let aiRouteCalled = false;
    await page.route(
      `**/api/curriculum/lessons/${lesson.id}/generate-flashcards`,
      async (route) => {
        aiRouteCalled = true;
        await route.fulfill({ json: { flashcards: MOCK_FLASHCARDS } });
      }
    );

    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?lesson=${lesson.id}`);
    await expect(page).not.toHaveURL(/signin/);

    const generateButton = page.getByRole("button", { name: /generate flashcards/i });
    await expect(generateButton).toBeVisible({ timeout: 15000 });
    await generateButton.click();

    await expect(page.getByText(MOCK_FLASHCARDS[0].front, { exact: true })).toBeVisible({
      timeout: 10000,
    });
    expect(aiRouteCalled).toBe(true);

    // Flip the card and check the explanation content rendered from the mock
    await page.getByText(MOCK_FLASHCARDS[0].front, { exact: true }).click();
    await expect(page.getByText("Distributes incoming traffic across servers.")).toBeVisible({
      timeout: 8000,
    });

    // Navigate to the next card to confirm the full mocked set renders
    await page.getByRole("button", { name: /next/i }).click();
    await expect(page.getByText(MOCK_FLASHCARDS[1].front, { exact: true })).toBeVisible({
      timeout: 8000,
    });
  });
});
