// The universe map: The Fief > a galaxy > a world.
// The address bar holds the position (#/orrypha/orrypha-engine), so links and Back work.
// To add a game, add it to data/projects.json and give it a world in data/universe.json.
import { drawPlanet } from './planet.js';

const map = document.getElementById('map');
const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const labels = document.getElementById('map-labels');
const trail = document.getElementById('trail');
const card = document.getElementById('world-card');
const title = document.getElementById('map-title');
const fly = document.getElementById('fly-to');
const still = matchMedia('(prefers-reduced-motion: reduce)');

const SQUASH = 0.6;        // how far galaxies lean away from us
const GALAXY_ZOOM = 2.2;
const WORLD_SIZE = 0.06;   // planet radius as a share of its galaxy's
const FLIGHT_MS = 1500;

let galaxies = [];
let games = new Map();
let width = 0, height = 0, open = 0, galaxyRadius = 0, tall = false;
// `open` is the height left above the bar of games.
let here = { galaxy: null, world: null };
let cam = null, from = null, to = null, flightStart = 0;
let frame = 0, visible = true, clock = 0, lastMs = 0;

function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const rand = seeded(42197);
const sky = Array.from({ length: 320 }, () => [rand() - 0.5, rand() - 0.5, rand() ** 3 * 1.5 + 0.5, rand() * 0.6 + 0.15]);
const TENET_STARS = [[0, -34], [46, -12], [88, -40], [62, 30], [14, 42], [-34, 14]];

function makeStars(seed) {
  const r = seeded(seed);
  return Array.from({ length: 900 }, (_, i) => {
    const d = r() ** 0.75;
    const scatter = (r() + r() - 1) * (0.3 + d * 0.45);
    return { a: (i % 2) * Math.PI + d * 4.6 + scatter, d, size: 0.5 + r() ** 4 * 1.8, light: 0.3 + r() * 0.7 };
  });
}

/* ---------- Places ---------- */

const pathTo = (g, w) => `#/${g.id}${w ? `/${w.game}` : ''}`;
// A galaxy with one world is a single stop: its link goes straight to the world.
const linkTo = g => pathTo(g, g.worlds.length === 1 ? g.worlds[0] : null);

function galaxyAt(g) {
  const [x, y] = tall ? g.tall : g.wide;
  return { x: x * width / 2, y: y * open / 2 };
}

function worldAt(g, w) {
  const c = galaxyAt(g);
  const x = w.at[0] * galaxyRadius, y = w.at[1] * galaxyRadius * SQUASH;
  const cos = Math.cos(g.tilt), sin = Math.sin(g.tilt);
  return { x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos };
}

function destination({ galaxy, world }) {
  if (world) {
    const planet = Math.min(width * (tall ? 0.2 : 0.17), open * 0.29) * (world.look === 'orrery' ? 0.72 : 1);
    return {
      ...worldAt(galaxy, world), s: planet / (galaxyRadius * WORLD_SIZE),
      ox: tall ? 0 : -width * 0.17, oy: tall ? -open * 0.15 : 0,
    };
  }
  if (galaxy) return { ...galaxyAt(galaxy), s: tall ? 1.7 : GALAXY_ZOOM, ox: 0, oy: 0 };
  return { x: 0, y: 0, s: 1, ox: 0, oy: 0 };
}

function readAddress() {
  const [galaxyId, gameId] = location.hash.slice(2).split('/');
  const galaxy = galaxies.find(g => g.id === galaxyId) || null;
  let world = galaxy && galaxy.worlds.find(w => w.game === gameId) || null;
  if (galaxy && !world && galaxy.worlds.length === 1) world = galaxy.worlds[0];
  return { galaxy, world };
}

/* ---------- Camera ---------- */

function travel(next, instant) {
  // The link that was followed is about to disappear, so keep keyboard users in place.
  const moveFocus = labels.contains(document.activeElement) || trail.contains(document.activeElement);
  here = next;
  to = destination(here);
  from = { ...(cam || to) };
  flightStart = performance.now();
  if (instant || still.matches || !cam) {
    cam = { ...to };
    from = null;
  }
  updatePanels();
  if (moveFocus) (here.galaxy ? trail.lastChild.firstChild : title).focus({ preventScroll: true });
  wake();
}

function moveCamera(now) {
  if (!from) return;
  const t = Math.min(1, (now - flightStart) / FLIGHT_MS);
  const e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  const sameDepth = Math.abs(Math.log(from.s / to.s)) < 0.5;
  // Between two worlds, pull back on the way so the trip is visible.
  const dip = sameDepth && from.s > 4 ? Math.sin(Math.PI * e) * Math.log(from.s / 1.5) : 0;
  cam.s = Math.exp(Math.log(from.s) * (1 - e) + Math.log(to.s) * e - dip);
  const left = sameDepth ? 1 - e : (1 / cam.s - 1 / to.s) / (1 / from.s - 1 / to.s);
  cam.x = to.x + (from.x - to.x) * left;
  cam.y = to.y + (from.y - to.y) * left;
  cam.ox = from.ox + (to.ox - from.ox) * e;
  cam.oy = from.oy + (to.oy - from.oy) * e;
  if (t === 1) {
    cam = { ...to };
    from = null;
  }
}

const project = p => ({
  x: (p.x - cam.x) * cam.s + width / 2 + cam.ox,
  y: (p.y - cam.y) * cam.s + open / 2 + cam.oy,
});

const fade = (value, start, end) => Math.max(0, Math.min(1, (value - start) / (end - start)));

/* ---------- Drawing ---------- */

function drawSky() {
  const spread = 1 + Math.log(cam.s) * 0.07;
  ctx.fillStyle = '#e9e2d4';
  for (const [x, y, size, light] of sky) {
    ctx.globalAlpha = light;
    ctx.fillRect(width / 2 + x * width * 1.1 * spread, height / 2 + y * height * 1.1 * spread, size, size);
  }
  ctx.globalAlpha = 1;
}

function drawTenets(alpha) {
  if (alpha <= 0) return;
  const c = tenetsAt();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(217,173,85,.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  TENET_STARS.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](c.x + x, c.y + y));
  ctx.closePath();
  ctx.stroke();
  TENET_STARS.forEach(([x, y]) => {
    const glow = ctx.createRadialGradient(c.x + x, c.y + y, 0, c.x + x, c.y + y, 9);
    glow.addColorStop(0, '#fff3d2');
    glow.addColorStop(0.25, 'rgba(240,200,120,.7)');
    glow.addColorStop(1, 'rgba(240,200,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x + x - 9, c.y + y - 9, 18, 18);
  });
  ctx.globalAlpha = 1;
}

const tenetsAt = () => tall
  ? { x: width * 0.2, y: open * 0.41 }
  : { x: width * 0.76, y: open * 0.22 };

function drawGalaxy(g, alpha) {
  const c = project(galaxyAt(g));
  const r = galaxyRadius * cam.s;
  if (alpha <= 0 || c.x + r < 0 || c.x - r > width || c.y + r < 0 || c.y - r > height) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(g.tilt);
  ctx.scale(1, SQUASH);
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  glow.addColorStop(0, 'rgba(255,238,205,.95)');
  glow.addColorStop(0.09, `hsla(${g.hue},75%,70%,.6)`);
  glow.addColorStop(0.4, `hsla(${g.hue},60%,42%,.2)`);
  glow.addColorStop(1, `hsla(${g.hue},60%,30%,0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  const spin = clock * 0.012;
  const grow = Math.min(2, Math.sqrt(cam.s));
  for (const s of g.stars) {
    ctx.globalAlpha = alpha * s.light * (1 - s.d * 0.45);
    ctx.fillStyle = s.d < 0.22 ? '#ffe9c0' : `hsl(${g.hue + s.light * 24},70%,${68 + s.light * 18}%)`;
    const size = s.size * grow;
    ctx.fillRect(Math.cos(s.a + spin) * s.d * r, Math.sin(s.a + spin) * s.d * r, size, size / SQUASH);
  }
  ctx.restore();
}

function drawWorlds(g) {
  const alpha = fade(cam.s, 1.25, 1.7);
  if (alpha <= 0) return;
  const r = galaxyRadius * WORLD_SIZE * cam.s;
  for (const w of g.worlds) {
    const p = project(worldAt(g, w));
    if (p.x + r * 2.2 < 0 || p.x - r * 2.2 > width || p.y + r * 2.2 < 0 || p.y - r * 2.2 > height) continue;
    ctx.globalAlpha = alpha;
    drawPlanet(ctx, p.x, p.y, r * (w.look === 'orrery' && cam.s < 4 ? 0.8 : 1), w.look, clock);
    ctx.globalAlpha = 1;
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);
  drawSky();
  drawTenets(1 - fade(cam.s, 1, 1.35));
  const galaxyAlpha = 1 - fade(cam.s, 6, 16) * 0.88;
  galaxies.forEach(g => drawGalaxy(g, galaxyAlpha));
  galaxies.forEach(drawWorlds);
  placeLabels();
}

function tick(now) {
  frame = 0;
  clock += Math.min(50, now - (lastMs || now)) / 1000;
  lastMs = now;
  moveCamera(now);
  render();
  if (visible && (from || !still.matches)) wake();
}

function wake() {
  if (!frame && visible && width) frame = requestAnimationFrame(tick);
}

/* ---------- Labels, trail and card ---------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeLabel(name, sub, href) {
  const a = el('a', 'map-label');
  a.href = href;
  a.append(el('strong', '', name), el('span', '', sub));
  labels.appendChild(a);
  return a;
}

function buildLabels() {
  for (const g of galaxies) {
    const names = g.worlds.map(w => games.get(w.game).title);
    g.label = makeLabel(g.name, names.join(' and '), linkTo(g));
    for (const w of g.worlds) {
      const game = games.get(w.game);
      w.label = makeLabel(w.name, game.title, pathTo(g, w));
      const link = el('a', '', game.title);
      link.href = pathTo(g, w);
      link.append(el('span', '', game.genre));
      w.flyLink = link;
      fly.appendChild(link);
    }
  }
  tenetsLabel = makeLabel('The Tenets', 'The laws every world keeps', '#tenets');
}
let tenetsLabel;

// The link covers the drawing above its text, so the galaxy itself can be clicked.
function place(label, p, rx, ry, show) {
  label.hidden = !show;
  if (!show) return;
  label.style.width = `${Math.max(rx * 2, 150)}px`;
  label.style.paddingTop = `${ry * 2 + 6}px`;
  label.style.transform = `translate(${p.x}px, ${p.y - ry}px) translateX(-50%)`;
}

function placeLabels() {
  const atRest = !from;
  const r = galaxyRadius * cam.s;
  for (const g of galaxies) {
    place(g.label, project(galaxyAt(g)), r * 0.85, r * 0.66, atRest && !here.galaxy);
    for (const w of g.worlds) {
      place(w.label, project(worldAt(g, w)), r * 0.16, r * WORLD_SIZE * 1.3, atRest && here.galaxy === g && !here.world);
    }
  }
  const t = tenetsAt();
  place(tenetsLabel, { x: t.x + 26, y: t.y }, 105, 46, atRest && !here.galaxy);
}

function crumb(text, href) {
  const item = el('li');
  const inner = el(href ? 'a' : 'span', '', text);
  if (href) inner.href = href;
  else {
    inner.setAttribute('aria-current', 'location');
    inner.tabIndex = -1;
  }
  item.appendChild(inner);
  return item;
}

function updatePanels() {
  const { galaxy, world } = here;
  map.dataset.level = world ? 'world' : galaxy ? 'galaxy' : 'universe';

  const crumbs = [crumb('The Fief', galaxy ? '#/' : null)];
  if (galaxy && galaxy.worlds.length > 1) crumbs.push(crumb(galaxy.name, world ? pathTo(galaxy) : null));
  if (world) crumbs.push(crumb(games.get(world.game).title));
  trail.replaceChildren(...crumbs);

  galaxies.forEach(g => g.worlds.forEach(w => {
    if (w === world) w.flyLink.setAttribute('aria-current', 'true');
    else w.flyLink.removeAttribute('aria-current');
  }));

  card.hidden = !world;
  if (!world) return;
  const game = games.get(world.game);
  const facts = el('dl');
  [['World', world.name], ['Address', world.address], ['Era', game.era], ['Genre', game.genre], ['Players', game.players]]
    .forEach(([k, v]) => facts.append(el('dt', '', k), el('dd', '', v)));
  const enter = el('a', 'button', 'Enter this world');
  enter.href = game.page;
  card.replaceChildren(el('h2', '', game.title), el('p', '', game.description), facts, enter);
}

/* ---------- Start ---------- */

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  width = map.clientWidth;
  height = map.clientHeight;
  open = height - fly.offsetHeight;
  tall = width < 720;
  galaxyRadius = Math.min(width, open) * (tall ? 0.27 : 0.25);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (galaxies.length) travel(here, true);
}

async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

async function start() {
  try {
    const [universe, projects] = await Promise.all([load('data/universe.json'), load('data/projects.json')]);
    games = new Map(projects.map(g => [g.id, g]));
    galaxies = universe.galaxies;
    galaxies.forEach((g, i) => { g.stars = makeStars(977 + i * 131); });
  } catch (err) {
    map.classList.add('map-failed');
    console.error('Could not load the universe map:', err);
    return;
  }
  buildLabels();
  here = readAddress();
  resize();
  new ResizeObserver(resize).observe(map);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastMs = 0;
    wake();
  }).observe(map);
  // Section links such as #tenets scroll the page and leave the map where it is.
  addEventListener('hashchange', () => {
    if (location.hash && !location.hash.startsWith('#/')) return;
    travel(readAddress());
    if (map.getBoundingClientRect().top < -80) map.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' });
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !here.galaxy) return;
    location.hash = here.world && here.galaxy.worlds.length > 1 ? pathTo(here.galaxy) : '#/';
  });
}

start();
