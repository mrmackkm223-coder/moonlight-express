'use strict';

const get = id => document.getElementById(id);
const scene = get('scene');
const stage = get('window');
const context = scene.getContext('2d');
const directions = [...document.querySelectorAll('[data-direction]')];
const motions = [...document.querySelectorAll('[data-motion]')];
const small = directions.map(button => button.querySelector('canvas').getContext('2d'));
const facing = directions.map(button => button.dataset.direction);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const source = new Image();
const cell = 48;
const pivot = [24, 36];
const timing = { idle: [540, 360, 550, 130], walk: [140, 110, 140, 110] };

let row = 2;
let motion = 'walk';
let frame = 0;
let playing = !reduced.matches;
let timer;
let anchor;
let backdrop;

// This small coastal print is drawn once per layout in the sprite's pixel grid.
// All marks are opaque, integer-aligned rectangles. No smoothing or image assets.
function paintPort(w, h) {
  const ctx = context;
  function block(x, y, width, height, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, width, height);
  }

  const horizon = Math.floor(h * .55);
  const floor = anchor[1] - 1;
  const middle = anchor[0];
  const tower = w - 11;

  block(0, 0, w, h, '#88c9ce');
  block(0, Math.floor(horizon * .26), w, h, '#b7dcce');
  block(0, Math.floor(horizon * .48), w, h, '#ffe1ac');
  block(0, horizon - 7, w, 7, '#ffbc87');
  block(0, horizon - 3, w, 3, '#f39b75');

  function cloud(x, y) {
    block(x + 4, y - 1, 13, 3, '#fff4cd');
    block(x + 6, y - 3, 6, 2, '#fff4cd');
    block(x + 7, y - 4, 4, 1, '#fff4cd');
    block(x, y + 1, 21, 2, '#fff4cd');
    block(x - 3, y + 3, 17, 1, '#f7d5a4');
    block(x + 5, y + 4, 20, 1, '#ffa97f');
  }
  cloud(-5, 8);
  cloud(w - 19, 5);
  block(15, 10, 9, 1, '#fff4cd');
  block(6, 14, 14, 1, '#ffedbb');
  block(w - 28, 9, 6, 1, '#fff4cd');
  block(middle - 12, 4, 7, 1, '#ffeabc');
  block(middle + 5, 6, 11, 1, '#fff4cd');

  function gull(x, y) {
    block(x - 2, y, 2, 1, '#375262');
    block(x, y + 1, 1, 1, '#375262');
    block(x + 1, y, 2, 1, '#375262');
  }
  gull(12, horizon - 11);
  gull(18, horizon - 14);
  gull(w - 20, horizon - 12);

  // A distant line of slate roofs below the old striped light.
  for (let x = -2; x < w; x += 4) {
    const rise = 1 + (x + 3) % 3;
    if (Math.abs(x - middle) > 12) {
      block(x, horizon - rise, 4, rise, '#a36a66');
      block(x + 1, horizon - rise - 1, 2, 1, '#8a6366');
      block(x + 1, horizon - 1, 1, 1, '#ffce82');
    }
  }
  block(tower - 1, horizon - 15, 3, 10, '#fff8d9');
  block(tower - 2, horizon - 9, 5, 5, '#fff8d9');
  block(tower + 1, horizon - 15, 1, 9, '#c48a72');
  block(tower - 1, horizon - 12, 3, 3, '#df5549');
  block(tower - 2, horizon - 15, 5, 1, '#23344c');
  block(tower - 1, horizon - 18, 3, 3, '#3d4053');
  block(tower, horizon - 17, 1, 2, '#ffe175');
  block(tower - 2, horizon - 18, 5, 1, '#953047');
  block(tower - 1, horizon - 19, 3, 1, '#d35248');
  block(tower, horizon - 21, 1, 2, '#35334a');
  block(tower, horizon - 22, 4, 1, '#df5549');
  block(tower, horizon - 7, 1, 2, '#3d4053');
  block(w - 16, horizon - 5, 16, 5, '#495267');
  block(w - 19, horizon - 3, 19, 3, '#3e4759');
  block(w - 15, horizon - 6, 15, 1, '#ae674a');
  block(w - 13, horizon - 5, 3, 2, '#81554d');
  block(w - 8, horizon - 2, 8, 1, '#6d4b4b');

  block(0, horizon, w, floor - horizon, '#23989c');
  block(0, horizon, w, 1, '#88d4bd');
  block(0, floor - 3, w, 3, '#256a7a');
  for (let i = 0; i < 33; i++) {
    const x = (i * 31 + i * i) % w;
    const y = horizon + 1 + (i * 7 + i * i) % (floor - horizon - 1);
    block(x, y, 1 + i % 5, 1, ['#4cb8ad', '#f4db98', '#196274'][i % 3]);
  }

  // The moored sloop and its reflection.
  const line = horizon + 3;
  block(11, line - 12, 1, 11, '#593a41');
  for (let i = 0; i < 6; i++) {
    block(10 - i, line - 8 + i, 1 + i, 1, '#fff0c6');
  }
  block(13, line - 6, 1, 4, '#ffde99');
  block(14, line - 4, 2, 2, '#ffde99');
  block(11, line - 11, 4, 1, '#da4b48');
  block(4, line - 1, 15, 1, '#472e42');
  block(6, line, 11, 1, '#974442');
  block(7, line + 1, 9, 1, '#25445c');
  block(10, line + 3, 5, 1, '#e8b776');

  // Sawn planks, nails, tarred piles and a shallow grounding shadow.
  block(0, floor, w, h - floor, '#875546');
  block(0, floor, w, 1, '#ffc471');
  for (let y = floor + 1; y < h; y += 4) {
    block(0, y, w, 3, '#bc7653');
    block(0, y, w, 1, '#e89a63');
    for (let x = -10 + (y % 5) * 3; x < w; x += 19) {
      block(x, y, 1, 3, '#82503f');
      block(x + 2, y + 1, 1, 1, '#68434a');
      block(x + 6, y + 2, 8, 1, '#d18a54');
    }
  }
  for (const x of [0, w - 5]) {
    block(x, floor - 7, 5, 10, '#382d42');
    block(x, floor - 7, 5, 1, '#ffe09e');
    block(x + 1, floor - 6, 2, 8, '#724041');
    block(x, floor - 4, 5, 1, '#d49960');
    block(x, floor - 2, 5, 1, '#c37551');
  }
  block(middle - 9, floor + 1, 18, 1, '#724043');
  block(middle - 7, floor + 2, 14, 1, '#8c5045');
  return ctx.getImageData(0, 0, w, h);
}

function sprite(ctx, direction, x, y) {
  const col = (motion === 'walk' ? 4 : 0) + frame;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, col * cell, direction * cell, cell, cell, x, y, cell, cell);
}

function render() {
  if (!backdrop) return;
  context.putImageData(backdrop, 0, 0);
  sprite(context, row, anchor[0] - pivot[0], anchor[1] - pivot[1]);
  small.forEach((ctx, i) => {
    ctx.clearRect(0, 0, cell, cell);
    sprite(ctx, i, 0, 0);
  });
  get('counter').textContent = 'Frame ' + (frame + 1) + '/4';
}

function layout() {
  const { clientWidth: width, clientHeight: height } = stage;
  if (!width || !height) return;
  const scale = Math.max(1, Math.floor(Math.min(width / 65, height / 41)));
  const w = Math.ceil(width / scale);
  const h = Math.ceil(height / scale);
  scene.width = w;
  scene.height = h;
  scene.style.width = w * scale + 'px';
  scene.style.height = h * scale + 'px';
  anchor = [Math.floor(w / 2), Math.floor(h * .78)];
  backdrop = paintPort(w, h);
  get('scale').textContent = scale + '× detail';
  render();
}

function schedule() {
  clearTimeout(timer);
  if (!playing || document.hidden) return;
  timer = setTimeout(() => {
    frame = (frame + 1) % 4;
    render();
    schedule();
  }, timing[motion][frame]);
}

function update() {
  directions.forEach((button, i) => button.setAttribute('aria-pressed', i === row));
  motions.forEach(button => button.setAttribute('aria-pressed', motion === button.dataset.motion));
  get('toggle').querySelector('span').textContent = playing ? 'Pause' : 'Play';
  get('symbol').setAttribute('d', playing ? 'M3 2h4v12H3zM10 2h4v12h-4z' : 'M3 1l11 7-11 7z');
  const text = (motion === 'walk' ? 'Walk' : 'Idle') + ' · ' + facing[row];
  get('pose').textContent = text;
  get('status').textContent = text + (playing ? ', playing' : ', paused on frame ' + (frame + 1));
  scene.setAttribute('aria-label', 'Courier on the pier in a yellow rain hood and scarlet satchel. ' + text);
  render();
  schedule();
}

function act(action) {
  if (facing.includes(action)) row = facing.indexOf(action);
  if (action === 'idle' || action === 'walk') {
    motion = action;
    frame = 0;
  }
  if (action === 'toggle') playing = !playing;
  if (action === 'step') {
    playing = false;
    frame = (frame + 1) % 4;
  }
  if (action === 'rest') {
    playing = false;
    motion = 'idle';
    frame = 0;
  }
  update();
}

function start() {
  if (source.naturalWidth !== cell * 8 || source.naturalHeight !== cell * 4) {
    loadError();
    return;
  }
  get('loading').hidden = true;
  get('panel').hidden = false;
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('click', () => act(button.dataset.direction || button.dataset.motion || button.id));
  }
  const shortcuts = new Map([
    ['arrowleft', 'left'], ['arrowright', 'right'], ['arrowup', 'up'], ['arrowdown', 'down'],
    ['i', 'idle'], ['w', 'walk'], [' ', 'toggle'], ['.', 'step'], ['r', 'rest']
  ]);
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    const action = shortcuts.get(event.key.toLowerCase());
    if (!action) return;
    if (event.key === ' ' && event.target.closest('button')) return;
    event.preventDefault();
    if (!event.repeat || action === 'step') act(action);
  });
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      playing = false;
      update();
    }
  });
  layout();
  update();
  new ResizeObserver(layout).observe(stage);
}

function loadError() {
  get('loading').textContent = 'The courier sheet could not load. Keep courier.png beside this page and reload.';
}

source.onload = start;
source.onerror = loadError;
source.src = 'courier.png';
