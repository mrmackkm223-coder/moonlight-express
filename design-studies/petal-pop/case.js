'use strict';
(() => {
  const q = id => document.getElementById(id);
  const formats = q('formats');
  const views = {
    square: [1080, 'Square', 'The copy sits beside the flower to keep its face clear at thumbnail size.'],
    feed: [1350, 'Feed', 'The headline sits above the flower so both versions read from top to bottom.'],
    story: [1920, 'Story', 'I left the ends for decorative details so the words and play button sit away from the top and bottom edges.']
  };
  const ratios = [...formats.querySelectorAll('button')];
  const images = document.querySelectorAll('img[data-version]');
  formats.hidden = false;
  for (const btn of ratios) btn.addEventListener('click', () => {
    const key = btn.dataset.shape;
    const [h, label, note] = views[key];
    for (const el of ratios) el.setAttribute('aria-pressed', String(el === btn));
    for (const img of images) {
      const url = img.dataset.version + '-' + key + '.jpg';
      img.height = h;
      img.src = url;
      img.closest('figure').querySelector('.full').href = url;
      const desc = img.alt.replace(' WAV + OGG.', '');
      img.alt = key === 'square' ? desc + ' WAV + OGG.' : desc;
    }
    q('size').textContent = label + ' · 1080 × ' + h + ' px. ' + note;
  });

  // Only the six free sounds are in this strip. Their starts are 1.2 seconds apart.
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context || !window.fetch) return;
  const fallback = q('fallback'), play = q('play'), padBox = q('pads'), status = q('heard');
  const pads = [...padBox.querySelectorAll('button')];
  const captions = ['Tap · A short wooden knock', 'Confirm · A pair of soft mallet notes',
    'Open · A hollow wooden sound', 'Pick up · A bright ceramic ping',
    'Reward · A ringing chime', 'Level up · A short, rising tune'];
  let context, pending, node, frame, serial = 0;
  let mode = null;
  const reset = () => {
    serial += 1;
    cancelAnimationFrame(frame);
    if (node) {
      node.onended = null;
      node.stop();
      node.disconnect();
      node = null;
    }
    for (const b of pads) b.removeAttribute('data-lit');
    mode = null;
    play.innerHTML = '<span aria-hidden="true">▶</span> Play all six';
  };
  function light(i) {
    if (pads[i].hasAttribute('data-lit')) return;
    pads.forEach((el, k) => el.toggleAttribute('data-lit', k === i));
    status.textContent = captions[i];
  }
  async function listen(index) {
    const stop = index === -1 && mode !== null;
    reset();
    if (stop) { status.textContent = 'Playback stopped.'; return; }
    const id = serial;
    mode = index;
    play.innerHTML = '<span aria-hidden="true">■</span> Stop';
    status.textContent = 'Loading the sampler…';
    try {
      if (!context) context = new Context();
      const permission = context.resume();
      if (!pending) pending = fetch('sampler.mp3').then(r => {
        if (!r.ok) throw new Error('File unavailable');
        return r.arrayBuffer();
      }).then(data => context.decodeAudioData(data));
      const [buffer] = await Promise.all([pending, permission]);
      if (id !== serial) return;
      const full = index === -1;
      const offset = full ? 0 : index * 1.2;
      const duration = full || index === 5 ? buffer.duration - offset : 1.2;
      const clip = context.createBufferSource();
      node = clip;
      clip.buffer = buffer;
      clip.connect(context.destination);
      clip.onended = () => {
        if (id !== serial) return;
        node = null;
        clip.disconnect();
        reset();
        status.textContent = full ? 'All six played. Choose a sound to hear it again.' : captions[index];
      };
      const start = context.currentTime;
      clip.start(start, offset, duration);
      function sync() {
        if (id !== serial) return;
        light(full ? Math.min(5, Math.floor((context.currentTime - start) / 1.2)) : index);
        if (full) frame = requestAnimationFrame(sync);
      }
      sync();
    } catch {
      if (id !== serial) return;
      reset();
      play.hidden = padBox.hidden = true;
      fallback.hidden = false;
      status.textContent = 'Try the audio player or the market demo.';
    }
  }
  fallback.hidden = true;
  padBox.hidden = play.hidden = false;
  play.addEventListener('click', () => listen(-1));
  pads.forEach((b,i) => b.addEventListener('click', () => listen(i)));
  window.addEventListener('pagehide', () => {
    reset();
    fallback.querySelector('audio').pause();
    status.textContent = 'Try the wooden tap, then the level-up tune.';
  });
})();
