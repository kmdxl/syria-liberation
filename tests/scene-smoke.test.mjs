import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);

test("entry page has the expected scene layers", () => {
  assert.match(html, /<canvas id="cosmos"/);
  assert.match(html, /<canvas id="scene"/);
  assert.match(html, /class="date"[^>]*>8\/12\/2024<\/div>/);
});

test("both embedded JavaScript blocks parse", () => {
  assert.equal(scripts.length, 2, "expected the background and scene scripts");
  for (const [index, script] of scripts.entries()) {
    assert.doesNotThrow(() => new Function(script), "script block " + (index + 1));
  }
});

test("WebGL black particles share green particle specifications", () => {
  assert.match(html, /var particleCount=64000;/);
  assert.match(html, /var sameAsGreen=band===0\|\|band===2;/);
  assert.match(html, /sameAsGreen\?rand\(1\.55,3\.15\):rand\(1\.25,2\.65\)/);
  assert.match(html, /sameAsGreen\?rand\(\.92,\.99\):rand\(\.82,\.94\)/);
});

test("Canvas fallback preserves the same black and green particle count and size", () => {
  assert.ok(html.includes("var particleCount=band===1?600:1800;"));
  assert.match(html, /strands=\[\],batches=\[\[\],\[\],\[\],\[\],\[\],\[\]\]/);
  assert.match(html, /function drawBatch\(index,color,alpha\)/);
  assert.match(html, /drawBatch\(0,"rgb\(64,226,112\)",\.94\)/);
  assert.match(html, /drawBatch\(2,"rgb\(18,21,24\)",\.94\)/);
  assert.match(html, /drawBatch\(5,"rgb\(255,4,12\)",1\)/);
  assert.match(html, /addPoint\(x,y,rand\(-\.045,\.045\),color,rand\(1\.45,3\.25\),Math\.min\(1,v\+\.08\),band\)/);
  assert.match(html, /return\[24,28,32\]/);
});

test("Canvas fallback uses WebGL-equivalent projection for particles and filaments", () => {
  assert.match(html, /function projectPoint\(point,ca,sa,cb,sb,focalX,focalY\)/);
  assert.match(html, /var aspect=W\/H,focalX=aspect<1\?2\.0\*aspect:3\.05,focalY=aspect<1\?2\.45:3\.05/);
  assert.match(html, /var perspective=6\.3\/\(6\.3-depth\)/);
  assert.match(html, /projectPoint\(a,ca,sa,cb,sb,focalX,focalY\)/);
  assert.match(html, /projectPoint\(b,ca,sa,cb,sb,focalX,focalY\)/);
  assert.match(html, /nearAnyStar\(\(prev\.x\+x\)\*\.5,\(prev\.y\+y\)\*\.5\)/);
});

test("the black stripe atmosphere is positioned behind the projected black band", () => {
  assert.match(html, /var centerY=h\*\.5\+projection\*\.391/);
});

test("fireworks use a frame-rate independent simulation step", () => {
  assert.match(html, /var step=dt\*60;/);
  assert.match(html, /Math\.pow\(s\.drag,step\)/);
  assert.match(html, /nextLaunch=now\+rand\(310,650\)/);
  assert.match(html, /now-r\.trail\[0\]\.time>140/);
});

test("WebGL context loss activates Canvas fallback", () => {
  assert.match(html, /webglcontextlost/);
  assert.match(html, /startFallback\("WebGL context lost"\)/);
  assert.match(html, /if\(fallbackStarted\)return/);
  assert.match(html, /var TAU=Math\.PI\*2,fallbackStarted=false;/);
});

test("public entry page does not include local fullscreen launcher behavior", () => {
  assert.doesNotMatch(html, /requestFullscreen|Start-Fullscreen\.bat/);
});

test("the scene does not load external runtime assets", () => {
  const refs = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)]
    .map((match) => match[1])
    .filter((value) => !value.startsWith("#") && !value.startsWith("data:"));
  assert.deepEqual(refs, []);
});
