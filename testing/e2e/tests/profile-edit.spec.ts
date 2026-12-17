import { test, expect } from "../fixtures/auth";

test.describe("Profile editing", () => {
  test("updating bio reflects the new value after save", async ({ page }) => {
    const newBio = `E2E bio update ${Date.now()}`;

    await page.goto("/profile");
    await expect(page.getByRole("button", { name: /edit profile/i })).toBeVisible({
      timeout: 15000,
    });

    await page.getByRole("button", { name: /edit profile/i }).click();
    await expect(page.getByText("Profile Settings")).toBeVisible({ timeout: 8000 });

    const bioInput = page.getByPlaceholder("Tell us a little bit about yourself and your goals...");
    await bioInput.fill(newBio);
    await page.getByRole("button", { name: /save changes/i }).click();

    await expect(page.getByText(/profile saved/i)).toBeVisible({ timeout: 8000 });

    // Local state updates optimistically from the PATCH response — switching
    // back to Overview should already show the new value without a reload.
    await page.getByRole("button", { name: "Overview" }).click();
    await expect(page.getByText(newBio)).toBeVisible({ timeout: 8000 });

    // Confirm it was actually persisted server-side, not just held in memory.
    await page.reload();
    await expect(page.getByText(newBio)).toBeVisible({ timeout: 15000 });
  });
});
