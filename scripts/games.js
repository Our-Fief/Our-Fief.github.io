// Loads games from data/projects.json and renders them as 90s-style boxes.
// Shelf: small boxes. Click one to open it in the viewer, then click the box to flip the lid.

const GAMES_URL = './data/projects.json';

const shelf = document.getElementById('game-shelf');
const viewer = document.getElementById('game-viewer');
const viewerStage = document.getElementById('viewer-stage');
const viewerTitle = document.getElementById('viewer-title');
const viewerClose = document.getElementById('viewer-close');

let lastFocus = null;

function makeEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Crest: the first letter of the title inside a ring of ornament.
function makeCrest(title) {
  const crest = makeEl('div', 'box-crest');
  crest.appendChild(makeEl('span', null, title.charAt(0).toUpperCase()));
  return crest;
}

// Builds one box: front cover (flips open) + inside panel revealed beneath it.
function makeBox(game, { inViewer = false } = {}) {
  const box = makeEl('div', 'box');
  const palette = game.palette || {};
  box.style.setProperty('--box-main', palette.main || '#3b2a1a');
  box.style.setProperty('--box-accent', palette.accent || '#d9ad55');
  box.style.setProperty('--box-ink', palette.ink || '#1a1009');

  // Inside panel (parchment manual)
  const inside = makeEl('div', 'box-inside');
  inside.appendChild(makeEl('h4', null, game.title));
  inside.appendChild(makeEl('p', 'box-inside-status', game.status || ''));

  const specs = makeEl('dl', 'box-specs');
  [['Players', game.players], ['Platform', (game.platforms || []).join(', ')]]
    .filter(([, v]) => v)
    .forEach(([k, v]) => {
      specs.appendChild(makeEl('dt', null, k));
      specs.appendChild(makeEl('dd', null, v));
    });
  inside.appendChild(specs);

  if (game.features && game.features.length) {
    inside.appendChild(makeEl('h5', null, 'Features'));
    const list = makeEl('ul');
    game.features.forEach(f => list.appendChild(makeEl('li', null, f)));
    inside.appendChild(list);
  }

  if (game.description) inside.appendChild(makeEl('p', 'box-inside-desc', game.description));

  const cta = makeEl('a', 'box-cta', 'Ask about this game');
  cta.href = '#contact';
  inside.appendChild(cta);

  // Front cover
  const front = makeEl('div', 'box-front');
  const band = makeEl('div', 'box-band');
  band.appendChild(makeEl('span', null, game.tagline || 'Multiplayer'));
  front.appendChild(band);
  front.appendChild(makeCrest(game.title));
  front.appendChild(makeEl('h3', 'box-title', game.title));
  const foot = makeEl('div', 'box-foot');
  foot.appendChild(makeEl('span', null, (game.platforms || []).join(' · ') || 'PC'));
  if (game.status) foot.appendChild(makeEl('span', 'box-stamp', game.status));
  front.appendChild(foot);

  // Box body (spine) sits behind, so the lid opens over it
  box.appendChild(makeEl('div', 'box-spine'));
  box.appendChild(inside);
  box.appendChild(front);

  if (inViewer) box.classList.add('box-large');
  trackTilt(box);
  return box;
}

// The box turns toward the cursor while it hovers over it.
const TILT_DEGREES = 18;

function trackTilt(box) {
  box.addEventListener('pointermove', e => {
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    box.style.setProperty('--ry', `${(x * TILT_DEGREES).toFixed(2)}deg`);
    box.style.setProperty('--rx', `${(-y * TILT_DEGREES).toFixed(2)}deg`);
  });
  box.addEventListener('pointerleave', () => {
    box.style.setProperty('--ry', '0deg');
    box.style.setProperty('--rx', '0deg');
  });
}

function renderShelf(games) {
  games.forEach(game => {
    const card = makeEl('button', 'shelf-item');
    card.type = 'button';
    card.setAttribute('aria-label', `Open ${game.title}`);
    card.appendChild(makeBox(game));
    card.appendChild(makeEl('span', 'shelf-caption', game.title));
    card.addEventListener('click', () => openViewer(game));
    shelf.appendChild(card);
  });
}

function openViewer(game) {
  lastFocus = document.activeElement;
  viewerTitle.textContent = game.title;
  viewerStage.replaceChildren();

  const box = makeBox(game, { inViewer: true });
  box.tabIndex = 0;
  box.setAttribute('role', 'button');
  box.setAttribute('aria-expanded', 'false');
  box.setAttribute('aria-label', `${game.title} box. Press to open.`);
  const toggle = () => {
    const open = box.classList.toggle('is-open');
    box.setAttribute('aria-expanded', String(open));
  };
  box.addEventListener('click', e => {
    // Let the inside "Ask" link work without flipping the box shut.
    if (e.target.closest('.box-cta')) return;
    toggle();
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  });
  viewerStage.appendChild(box);
  viewerStage.appendChild(makeEl('p', 'viewer-hint', 'Click the box to open it.'));

  viewer.hidden = false;
  document.body.classList.add('viewer-open');
  viewerClose.focus();
}

function closeViewer() {
  viewer.hidden = true;
  viewerStage.replaceChildren();
  document.body.classList.remove('viewer-open');
  if (lastFocus) lastFocus.focus();
}

viewerClose.addEventListener('click', closeViewer);
viewer.addEventListener('click', e => {
  if (e.target === viewer) closeViewer();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !viewer.hidden) closeViewer();
});

async function loadGames() {
  try {
    const response = await fetch(GAMES_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    renderShelf(await response.json());
  } catch (err) {
    shelf.appendChild(makeEl('p', 'shelf-empty', 'Games are loading soon.'));
    console.error('Could not load games:', err);
  }
}

loadGames();
