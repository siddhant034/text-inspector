import assert from "node:assert/strict";
import { chromium } from "playwright";

const targetUrl = process.env.TEXT_INSPECTOR_URL || "https://siddhant034.github.io/text-inspector/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

try {
  const response = await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 60_000 });
  assert(response?.ok(), `Text Inspector did not load successfully: ${response?.status() ?? "no response"}`);

  const editor = page.getByRole("textbox", { name: "Enter text to inspect" });
  const insights = page.getByLabel("Text insights");
  await editor.fill("One two two.");

  assert.equal((await insights.locator(".stat-featured strong").textContent())?.trim(), "3", "Word count should update live");
  assert.equal((await insights.locator(".stat-card").nth(1).locator("strong").textContent())?.trim(), "12", "Character count should update live");
  assert.equal(await insights.locator(".word-list li").count(), 1, "Repeated-word analysis should find one repeated word");
  assert.match(await insights.locator(".word-list").innerText(), /two/i);

  await editor.fill("  alpha  beta\t");
  assert.equal(await insights.locator(".whitespace-section .check.warning").count(), 4, "Whitespace checks should flag leading/trailing whitespace, repeated spaces, and tabs");

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark", "Theme toggle should apply dark mode");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Switch to light mode" }).waitFor();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark", "Theme preference should persist after reload");

  await page.getByRole("button", { name: "Clear" }).click();
  await editor.waitFor();
  assert.equal(await editor.inputValue(), "", "Clear should empty the editor");
  assert.equal((await insights.locator(".stat-featured strong").textContent())?.trim(), "0", "Clear should reset the live word count");

  assert.deepEqual(pageErrors, [], `Browser errors: ${pageErrors.join("; ")}`);
  console.log("Text Inspector live smoke passed: published page load, live word/character counts, repeated-word detection, whitespace checks, theme persistence, and clear.");
} finally {
  await browser.close();
}
