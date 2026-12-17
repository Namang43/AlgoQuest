import { test, expect } from "../fixtures/auth";

test.describe("Sign In", () => {
  // No saved auth state — testing the login flow itself
  test.use({ storageState: { cookies: [], origins: [] } });

  test("valid credentials redirect to dashboard and store no token in web storage", async ({ page }) => {
    await page.goto("/signin");
    await page.getByPlaceholder("you@example.com").fill(process.env.TEST_USER_EMAIL!);
    await page.getByPlaceholder("Enter your password").fill(process.env.TEST_USER_PASSWORD!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL("/dashboard", { timeout: 15000 });

    const stored = await page.evaluate(() => ({
      localAuthToken: localStorage.getItem("auth_token"),
      sessionAuthToken: sessionStorage.getItem("auth_token"),
    }));
    expect(stored.localAuthToken).toBeNull();
    expect(stored.sessionAuthToken).toBeNull();

    // Reloading wipes JS memory — session must be restored via HttpOnly refresh cookie
    await page.reload();
    await expect(page).toHaveURL("/dashboard", { timeout: 15000 });
    await expect(page.getByText("My Courses")).toBeVisible({ timeout: 10000 });
  });

  test("wrong password shows inline error", async ({ page }) => {
    await page.goto("/signin");
    await page.getByPlaceholder("you@example.com").fill(process.env.TEST_USER_EMAIL!);
    await page.getByPlaceholder("Enter your password").fill("definitelywrongpassword999");
    await page.getByRole("button", { name: /sign in/i }).click();
    // Error renders inline in the form as red text (not a toast)
    await expect(
      page.getByText(/invalid email or password|incorrect|failed/i).first()
    ).toBeVisible({ timeout: 8000 });
  });
});

test.describe("Authenticated redirects & session persistence", () => {
  test("already logged-in user is redirected away from signin", async ({ page }) => {
    await page.goto("/signin");
    await expect(page).toHaveURL("/dashboard", { timeout: 15000 });
  });

  test("reload keeps the user logged in via HttpOnly refresh cookie", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByText("My Courses")).toBeVisible({ timeout: 10000 });

    await page.reload();
    await expect(page).toHaveURL("/dashboard", { timeout: 15000 });
    await expect(page.getByText("My Courses")).toBeVisible({ timeout: 10000 });
  });
});

test.describe("Forgot Password", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("submitting email shows the OTP code screen", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByPlaceholder("you@example.com").fill(process.env.TEST_USER_EMAIL!);
    await page.getByRole("button", { name: /send|reset/i }).click();
    // Flow is now OTP-based: "Check your email" heading + a 6-digit code input.
    await expect(
      page.getByRole("heading", { name: /check your email/i })
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder("000000")).toBeVisible();
  });
});

test.describe("Sign Out", () => {
  test("clearing session cookies redirects to signin on protected route", async ({ page, context }) => {
    await page.goto("/dashboard");
    await expect(page.getByText("My Courses")).toBeVisible({ timeout: 10000 });

    await context.clearCookies();
    await page.goto("/profile");
    await expect(page).toHaveURL(/signin/, { timeout: 10000 });
  });

  test("signing out revokes refresh cookie and syncs logout across tabs", async ({ page, context }) => {
    const secondTab = await context.newPage();

    await page.goto("/dashboard");
    await expect(page.getByText("My Courses")).toBeVisible({ timeout: 10000 });

    await secondTab.goto("/profile");
    await expect(secondTab).toHaveURL("/profile", { timeout: 15000 });

    // Trigger sign out from UserMenu in the first tab
    await page.getByRole("button", { name: /user menu/i }).click();
    await page.getByRole("menuitem", { name: /sign out/i }).click();

    // Both tabs should transition to logged-out state and redirect to signin
    await expect(page).toHaveURL(/signin|^\/$|\/$/, { timeout: 10000 });
    await expect(secondTab).toHaveURL(/signin/, { timeout: 10000 });

    // Reloading protected route stays logged out (refresh cookie was revoked)
    await page.goto("/profile");
    await expect(page).toHaveURL(/signin/, { timeout: 10000 });

    await secondTab.close();
  });
});
