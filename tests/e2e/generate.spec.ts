import { expect, test } from "@playwright/test";

test("generates a preview from a mocked API response", async ({ page }) => {
  await page.route("**/api/generate", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        result: {
          summary: "A timeline explainer.",
          editorialPlan: ["Lead with the latest development"],
          interactionPlan: ["Use a clickable timeline"],
          html: "<!doctype html><html><body><h1>Interactive explainer</h1><button>Start</button></body></html>",
          warnings: []
        }
      })
    });
  });

  await page.goto("/");
  await page
    .getByLabel("Story", { exact: true })
    .fill("This article has enough detail. ".repeat(8));
  await page.getByRole("button", { name: /generate/i }).click();

  await expect(page.getByText("A timeline explainer.")).toBeVisible();
  await expect(
    page
      .frameLocator("iframe[title='Generated interactive preview']")
      .getByText("Interactive explainer")
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /html source/i })).toBeHidden();
});
