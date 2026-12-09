import test from "node:test";
import assert from "node:assert/strict";
import { shouldRunRenderLoop } from "../src/runtime.js";

test("render loop runs only during active visible gameplay", () => {
  assert.equal(shouldRunRenderLoop({
    started: true, rendererReady: true, documentHidden: false, panelOpen: false
  }), true);
});

test("render loop stays stopped on title screen or before renderer creation", () => {
  assert.equal(shouldRunRenderLoop({
    started: false, rendererReady: true, documentHidden: false, panelOpen: false
  }), false);
  assert.equal(shouldRunRenderLoop({
    started: true, rendererReady: false, documentHidden: false, panelOpen: false
  }), false);
});

test("render loop pauses when tab is hidden or a story panel is open", () => {
  assert.equal(shouldRunRenderLoop({
    started: true, rendererReady: true, documentHidden: true, panelOpen: false
  }), false);
  assert.equal(shouldRunRenderLoop({
    started: true, rendererReady: true, documentHidden: false, panelOpen: true
  }), false);
});
