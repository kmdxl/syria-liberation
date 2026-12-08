import test, { after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pageUrl = pathToFileURL(resolve(root, "index.html")).href;

async function measureFrameRate(page, durationMs = 1000) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const intervals = [];
    let start = 0;
    let previous = 0;
    function sample(timestamp) {
      if (!start) start = timestamp;
      if (previous) intervals.push(timestamp - previous);
      previous = timestamp;
      if (timestamp - start >= duration) {
        const sorted = intervals.slice().sort((a, b) => a - b);
        const percentile = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0;
        resolve({
          frames: intervals.length,
          fps: Number((intervals.length * 1000 / Math.max(1, timestamp - start)).toFixed(1)),
          medianFrameMs: Number(percentile(0.5).toFixed(2)),
          p95FrameMs: Number(percentile(0.95).toFixed(2)),
        });
        return;
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }), durationMs);
}
const browser = await chromium.launch({
  headless: true,
  args: [
    "--no-sandbox",
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

after(async () => {
  await browser.close();
});

test("WebGL scene starts, survives resize, and falls back after context loss", { timeout: 60000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(pageUrl, { waitUntil: "load", timeout: 30000 });
  const initial = await page.evaluate(() => {
    const canvas = document.getElementById("scene");
    const gl = canvas.getContext("webgl");
    return {
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      webglAvailable: Boolean(gl),
      contextLost: gl ? gl.isContextLost() : null,
      date: document.querySelector(".date")?.textContent,
    };
  });

  assert.equal(initial.webglAvailable, true, "Chromium should provide WebGL using SwiftShader");
  assert.equal(initial.contextLost, false);
  assert.ok(initial.canvasWidth > 0 && initial.canvasHeight > 0);
  assert.equal(initial.date, "8/12/2024");

  await page.setViewportSize({ width: 390, height: 844 });
  const portrait = await page.evaluate(() => ({
    width: document.getElementById("scene").width,
    height: document.getElementById("scene").height,
  }));
  assert.ok(portrait.width > 0 && portrait.height > 0);
  const webglMetrics = await measureFrameRate(page);
  console.log("WEBGL_FRAME_METRICS " + JSON.stringify(webglMetrics));
  assert.ok(webglMetrics.frames > 5, "the WebGL page should continue animating");

  const canLoseContext = await page.evaluate(() => {
    const gl = document.getElementById("scene").getContext("webgl");
    const extension = gl?.getExtension("WEBGL_lose_context");
    if (!extension) return false;
    extension.loseContext();
    return true;
  });
  assert.equal(canLoseContext, true, "SwiftShader Chromium should expose WEBGL_lose_context");
  await page.waitForSelector("#fallback", { timeout: 15000 });

  assert.deepEqual(errors, [], "the WebGL page should not throw runtime errors");
  await page.close();
});

test("Canvas fallback starts cleanly when WebGL is unavailable and handles portrait resize", { timeout: 60000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const nativeGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind === "webgl" || kind === "experimental-webgl") return null;
      return nativeGetContext.call(this, kind, ...args);
    };
  });

  await page.goto(pageUrl, { waitUntil: "load", timeout: 30000 });
  await page.waitForSelector("#fallback", { timeout: 15000 });
  const initial = await page.evaluate(() => {
    const canvas = document.getElementById("fallback");
    return {
      exists: Boolean(canvas),
      width: canvas?.width ?? 0,
      height: canvas?.height ?? 0,
      date: document.querySelector(".date")?.textContent,
    };
  });
  assert.equal(initial.exists, true);
  assert.ok(initial.width > 0 && initial.height > 0);
  assert.equal(initial.date, "8/12/2024");

  await page.setViewportSize({ width: 390, height: 844 });
  const portrait = await page.evaluate(() => ({
    width: document.getElementById("fallback").width,
    height: document.getElementById("fallback").height,
  }));
  assert.ok(portrait.width > 0 && portrait.height > 0);
  const canvasMetrics = await measureFrameRate(page);
  console.log("CANVAS_FRAME_METRICS " + JSON.stringify(canvasMetrics));
  assert.ok(canvasMetrics.frames > 5, "the Canvas fallback should continue animating");
  assert.deepEqual(errors, [], "the Canvas fallback should not throw runtime errors");
  await page.close();
});
