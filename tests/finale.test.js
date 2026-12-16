import test from "node:test";
import assert from "node:assert/strict";
import { createConfettiBurst } from "../src/finale.js";

test("the finale creates three separate celebratory popper bursts", () => {
  const particles = createConfettiBurst(1200, 800, () => 0.5);
  assert.equal(particles.length, 228);
  assert.ok(particles.some(particle => particle.x === 66));
  assert.ok(particles.some(particle => particle.x === 600));
  assert.ok(particles.some(particle => particle.x === 1134));
  assert.ok(particles.every(particle =>
    Number.isFinite(particle.vx) &&
    Number.isFinite(particle.vy) &&
    particle.life > 0 &&
    particle.color.startsWith("#")
  ));
});

test("confetti particles have varied sizes and spin", () => {
  let index = 0;
  const particles = createConfettiBurst(900, 600, () => ((index++ * 37) % 100) / 100);
  assert.ok(new Set(particles.map(particle => particle.color)).size > 1);
  assert.ok(new Set(particles.map(particle => particle.width)).size > 1);
  assert.ok(particles.some(particle => particle.circle));
  assert.ok(particles.some(particle => !particle.circle));
});
