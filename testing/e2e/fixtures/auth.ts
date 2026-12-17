import { test as base, expect } from "@playwright/test";

const API_BASE = process.env.API_BASE_URL || "http://localhost:8000";

function isExplicitlyUnauthenticated(storageState: unknown): boolean {
  if (typeof storageState !== "object" || storageState === null) return false;
  if (!("cookies" in storageState)) return false;
  const cookies = (storageState as { cookies?: unknown }).cookies;
  return Array.isArray(cookies) && cookies.length === 0;
}

export const test = base.extend<{ authToken: string }>({
  authToken: async ({ context, storageState }, use) => {
    if (isExplicitlyUnauthenticated(storageState)) {
      await use("");
      return;
    }

    const email = process.env.TEST_USER_EMAIL;
    const password = process.env.TEST_USER_PASSWORD;
    if (!email || !password) {
      throw new Error(
        "TEST_USER_EMAIL and TEST_USER_PASSWORD must be set. " +
        "Create a test user in Django: python manage.py create_test_user",
      );
    }

    // Authenticate directly in this test's BrowserContext so each test receives
    // its own independent HttpOnly refresh_token cookie chain (the backend rotates
    // and revokes the refresh cookie on every /api/auth/refresh call).
    const res = await context.request.post(`${API_BASE}/api/auth/login`, {
      data: { email, password },
    });
    if (!res.ok()) {
      throw new Error(
        `Fixture login failed (${res.status()}): ${await res.text()}`,
      );
    }
    const body = (await res.json()) as { token: string };
    await use(body.token);
  },

  page: async ({ page, authToken: _authToken }, use) => {
    await use(page);
  },
});

export { expect };
