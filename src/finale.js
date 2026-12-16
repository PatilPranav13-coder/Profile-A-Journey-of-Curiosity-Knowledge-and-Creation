const COLORS = ["#a5f0dc", "#e4bf83", "#d4e4f0", "#ef9a84", "#8db4a7", "#f6e4b8"];

/** Create three confetti bursts from the bottom of the screen. */
export function createConfettiBurst(width, height, random = Math.random) {
  const launchers = [
    { x: width * 0.055, y: height * 0.84, angle: -0.83 },
    { x: width * 0.5, y: height * 0.96, angle: -Math.PI / 2 },
    { x: width * 0.945, y: height * 0.84, angle: -2.31 }
  ];
  return launchers.flatMap((launcher) =>
    Array.from({ length: 76 }, () => {
      const angle = launcher.angle + (random() - 0.5) * 1.14;
      const speed = 4 + random() * 8.5;
      return {
        x: launcher.x,
        y: launcher.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        width: 3 + random() * 5,
        height: 5 + random() * 8,
        rotation: random() * Math.PI,
        spin: (random() - 0.5) * 0.24,
        gravity: 0.075 + random() * 0.075,
        drag: 0.992 + random() * 0.006,
        life: 4.5 + random() * 3.8,
        color: COLORS[Math.floor(random() * COLORS.length)],
        circle: random() > 0.82
      };
    })
  );
}

/**
 * Start a short, canvas-based celebration. Returns a cleanup function so the
 * finale can stop the effect when the visitor returns Home.
 */
export function startFinaleCelebration(canvas) {
  if (!canvas || typeof window === "undefined") return () => {};
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};

  const context = canvas.getContext?.("2d");
  if (!context) return () => {};

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const particles = createConfettiBurst(width, height);
  let animationFrame = 0;
  let previousTime = 0;
  let elapsed = 0;
  let active = true;

  function stop() {
    active = false;
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    context.clearRect(0, 0, width, height);
  }

  function draw(now) {
    if (!active) return;
    const delta = previousTime ? Math.min((now - previousTime) / 16.67, 2) : 1;
    previousTime = now;
    elapsed += delta * 16.67;
    context.clearRect(0, 0, width, height);

    let visible = 0;
    for (const particle of particles) {
      if (particle.life <= 0) continue;
      visible++;
      particle.vy += particle.gravity * delta;
      particle.vx *= particle.drag;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.rotation += particle.spin * delta;
      particle.life -= delta / 60;

      context.save();
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.globalAlpha = Math.min(1, particle.life * 0.8);
      context.fillStyle = particle.color;
      if (particle.circle) {
        context.beginPath();
        context.arc(0, 0, particle.width * 0.62, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillRect(-particle.width / 2, -particle.height / 2, particle.width, particle.height);
      }
      context.restore();
    }

    if (active && visible && elapsed < 8200) {
      animationFrame = window.requestAnimationFrame(draw);
    } else {
      stop();
    }
  }

  animationFrame = window.requestAnimationFrame(draw);
  return stop;
}
