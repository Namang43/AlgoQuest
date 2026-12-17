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

const MOCK_QUESTIONS = [
  {
    id: 2001,
    question: "What is the primary purpose of a load balancer?",
    questionType: "mcq",
    options: [
      "Distribute traffic across multiple servers",
      "Compile source code",
      "Encrypt data at rest",
      "Render the user interface",
    ],
    order: 0,
  },
  {
    id: 2002,
    question: "REST APIs are stateless.",
    questionType: "true_false",
    options: ["True", "False"],
    order: 1,
  },
];

const MOCK_EVALUATION = {
  score: 1,
  total_questions: 2,
  percentage: 50,
  results: [
    {
      question_id: 2001,
      selected_index: 0,
      correct_answer: 0,
      is_correct: true,
      explanation: "Load balancers distribute incoming traffic across multiple servers.",
    },
    {
      question_id: 2002,
      selected_index: 0,
      correct_answer: 0,
      is_correct: false,
      explanation: "REST APIs do not store client state between requests.",
    },
  ],
};

test.describe("AI Quiz Generator", () => {
  test("generating a quiz mocks the AI call and renders the questions", async ({ page, request, authToken }) => {
    const lesson = await getFirstLesson(request, authToken);
    expect(lesson, "No lesson found — run: python manage.py create_test_user").toBeTruthy();

    let generateCalled = false;
    let evaluateCalled = false;

    await page.route(
      `**/api/curriculum/lessons/${lesson.id}/generate-quiz`,
      async (route) => {
        generateCalled = true;
        await route.fulfill({ json: { questions: MOCK_QUESTIONS } });
      }
    );

    await page.route(
      `**/api/curriculum/lessons/${lesson.id}/evaluate-quiz`,
      async (route) => {
        evaluateCalled = true;
        await route.fulfill({ json: MOCK_EVALUATION });
      }
    );

    await page.goto(`/cohort/${COHORT_SLUG}/curriculum?lesson=${lesson.id}`);
    await expect(page).not.toHaveURL(/signin/);

    const generateButton = page.getByRole("button", { name: /generate quiz/i });
    await expect(generateButton).toBeVisible({ timeout: 15000 });
    await generateButton.click();

    await expect(page.getByText(MOCK_QUESTIONS[0].question, { exact: true })).toBeVisible({
      timeout: 10000,
    });
    expect(generateCalled).toBe(true);

    // Answer the first question — auto-advances to the next one
    await page.getByText(MOCK_QUESTIONS[0].options[0], { exact: true }).click();
    await expect(page.getByText(MOCK_QUESTIONS[1].question, { exact: true })).toBeVisible({
      timeout: 8000,
    });

    // Answer the second (last) question, then submit for evaluation
    await page.getByText("True", { exact: true }).first().click();

    const submitButton = page.getByRole("button", { name: /submit quiz/i });
    await expect(submitButton).toBeEnabled({ timeout: 8000 });
    await submitButton.click();

    await expect(page.getByText(/Score:\s*1\s*\/\s*2\s*\(50%\)/)).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByText(MOCK_EVALUATION.results[0].explanation)
    ).toBeVisible({ timeout: 8000 });
    expect(evaluateCalled).toBe(true);
  });
});
