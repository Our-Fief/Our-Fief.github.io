// Draws one world on a canvas. Shared by the universe map and the game pages.
// Light always comes from the upper left.

const LOOKS = {
  veiled: { light: '#7fa39a', mid: '#23423f', dark: '#050b0d', land: 'rgba(160,214,196,.10)', rim: '150,225,200' },
  ember: { light: '#e0a35c', mid: '#7d2530', dark: '#16060c', land: 'rgba(60,10,22,.55)', rim: '240,150,100' },
  orrery: { light: '#a9d6c8', mid: '#2b6f74', dark: '#06191d', land: 'rgba(222,190,120,.42)', rim: '150,220,220' },
  citylit: { light: '#8d8a94', mid: '#3d3440', dark: '#0c070b', land: 'rgba(20,12,18,.6)', rim: '255,140,70' },
};

// Fixed blobs of land: angle, distance from centre, width, height (radius = 1).
const LAND = [
  [0.3, 0.35, 0.5, 0.26], [1.7, 0.55, 0.42, 0.2], [2.9, 0.3, 0.36, 0.3],
  [4.1, 0.6, 0.5, 0.22], [5.2, 0.45, 0.3, 0.34], [5.9, 0.8, 0.3, 0.16],
];

function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function halfRings(ctx, r, time, front) {
  ctx.strokeStyle = 'rgba(226,190,112,.8)';
  [1.45, 1.75, 2.05].forEach((size, i) => {
    ctx.save();
    ctx.rotate(-0.35 + i * 0.16);
    ctx.lineWidth = Math.max(0.6, r * (0.03 - i * 0.006));
    ctx.beginPath();
    ctx.ellipse(0, 0, r * size, r * size * 0.3, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    ctx.stroke();
    // Beads ride the two outer rings: Kaet's moons, Nox and Sera.
    const a = (time * (0.25 - i * 0.07) + i * 2.4) % (Math.PI * 2);
    if (i > 0 && (a < Math.PI) === front) {
      disc(ctx, Math.cos(a) * r * size, Math.sin(a) * r * size * 0.3, r * 0.085, i === 1 ? '#8fa3a8' : '#f0dcae');
    }
    ctx.restore();
  });
}

export function drawPlanet(ctx, x, y, r, look, time) {
  const c = LOOKS[look];
  ctx.save();
  ctx.translate(x, y);

  const air = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.35);
  air.addColorStop(0, `rgba(${c.rim},.32)`);
  air.addColorStop(1, `rgba(${c.rim},0)`);
  disc(ctx, 0, 0, r * 1.35, air);

  if (look === 'orrery') halfRings(ctx, r, time, false);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  const ground = ctx.createRadialGradient(-r * 0.5, -r * 0.55, 0, -r * 0.2, -r * 0.2, r * 1.5);
  ground.addColorStop(0, c.light);
  ground.addColorStop(0.45, c.mid);
  ground.addColorStop(1, c.dark);
  ctx.fillStyle = ground;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // One path, filled once, so overlapping blobs join into continents.
  ctx.fillStyle = c.land;
  ctx.beginPath();
  for (const [a, d, w, h] of LAND) {
    const bx = Math.cos(a) * d * r;
    const by = Math.sin(a) * d * r;
    for (let k = 0; k <= 48; k++) {
      const t = (k / 48) * Math.PI * 2;
      const coast = 1 + 0.2 * Math.sin(t * 3 + a * 4) + 0.13 * Math.sin(t * 7 + a * 9) + 0.07 * Math.sin(t * 13 + a);
      const px = bx + Math.cos(t) * w * r * coast;
      const py = by + Math.sin(t) * h * r * coast;
      if (k) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();

  if (look === 'veiled') {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(190,225,215,${0.05 + (i % 3) * 0.025})`;
      ctx.beginPath();
      ctx.ellipse(Math.sin(time * 0.12 + i * 1.9) * r * 0.35, (i / 3 - 1) * r * 0.9, r * 1.1, r * 0.13, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Night side
  const night = ctx.createRadialGradient(-r * 0.55, -r * 0.6, r * 0.5, -r * 0.45, -r * 0.5, r * 1.75);
  night.addColorStop(0, 'rgba(3,3,8,0)');
  night.addColorStop(0.75, 'rgba(3,3,8,.86)');
  night.addColorStop(1, 'rgba(3,3,8,.95)');
  ctx.fillStyle = night;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  if (look === 'citylit') {
    for (let i = 0; i < 90; i++) {
      const a = -0.5 + ((i * 0.618) % 1) * 2.5;
      const d = 0.35 + ((i * 0.377) % 1) * 0.58;
      ctx.fillStyle = `rgba(255,${150 + (i % 5) * 18},80,${0.4 + (i % 4) * 0.15})`;
      const s = r * (0.008 + (i % 3) * 0.005);
      ctx.fillRect(Math.cos(a) * d * r, Math.sin(a) * d * r, s, s);
    }
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.85, Math.PI * 1.75);
  ctx.strokeStyle = `rgba(${c.rim},.7)`;
  ctx.lineWidth = Math.max(0.6, r * 0.012);
  ctx.stroke();

  if (look === 'orrery') halfRings(ctx, r, time, true);
  ctx.restore();
}
