// Draws the large planets on the game pages and in the home page's game panels.
import { drawPlanet } from './planet.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function animatePlanet(canvas) {
  const ctx = canvas.getContext('2d');
  const look = canvas.dataset.look;
  const share = look === 'orrery' ? 0.235 : 0.36; // leaves room for the rings
  let visible = false;
  let frame = 0;

  function draw(ms) {
    frame = 0;
    const size = canvas.clientWidth;
    const pixels = Math.round(size * Math.min(devicePixelRatio || 1, 2));
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    ctx.setTransform(pixels / size, 0, 0, pixels / size, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawPlanet(ctx, size / 2, size / 2, size * share, look, ms / 1000);
    if (!still) wake();
  }

  function wake() {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(canvas);
  new ResizeObserver(wake).observe(canvas);
}

document.querySelectorAll('canvas[data-look]').forEach(animatePlanet);
