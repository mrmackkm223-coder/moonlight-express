'use strict';

// The stills and quote links stand alone. Films only start after an explicit action.
const films = [...document.querySelectorAll('video[data-view="film"]')];
for (const figure of document.querySelectorAll('[data-study]')) {
  const film = figure.querySelector('video');
  const views = figure.querySelectorAll('[data-view]');
  const bar = figure.querySelector('.views');
  const stills = figure.querySelectorAll('button[data-mode]:not([data-mode="film"])');
  const play = figure.querySelector('button[data-mode="film"]');
  const label = play.querySelector('span');
  const title = figure.dataset.study;
  const error = figure.querySelector('.error');
  const initialText = label.textContent;
  const icon = play.querySelector('path');
  const triangle = icon.getAttribute('d');
  const primary = bar ? 'assembled' : 'still';
  let previous = primary;
  let version = 0;

  function show(mode) {
    for (const view of views) view.hidden = view.dataset.view !== mode;
    for (const button of stills) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
    if (mode !== 'film') {
      previous = mode;
      version++;
      film.pause();
      if (film.readyState) film.currentTime = 0;
    }
    sync();
  }

  function sync() {
    const active = !film.hidden && !film.paused && !film.ended;
    const action = film.hidden ? initialText : film.ended ? 'Replay' :
      active ? 'Pause' : film.currentTime > 0 ? 'Resume' : initialText;
    label.textContent = action;
    play.setAttribute('aria-label', action + ' · ' + title + ' film');
    icon.setAttribute('d', active ? 'M1 1h3.5v12H1zm6.5 0H11v12H7.5z' : triangle);
    if (bar) play.classList.toggle('current', !film.hidden);
  }

  function problem() {
    if (film.hidden) return;
    show(previous);
    error.textContent = 'The film couldn’t play here. You can still view the render and request a quote.';
    error.hidden = false;
  }

  for (const button of stills) {
    button.addEventListener('click', () => {
      error.hidden = true;
      show(button.dataset.mode);
      const selected = figure.querySelector('[data-view="' + button.dataset.mode + '"]');
      const still = selected.querySelector('img') || selected;
      still.decode().catch(() => {
        if (selected.hidden || still.naturalWidth) return;
        if (button.dataset.mode === 'exploded') show(primary);
        error.textContent = 'This view couldn’t load. You can still play the film.';
        error.hidden = false;
      });
    });
  }
  play.addEventListener('click', () => {
    error.hidden = true;
    if (!film.hidden && !film.paused && !film.ended) {
      film.pause();
      return;
    }
    const request = ++version;
    show('film');
    if (film.ended) film.currentTime = 0;
    if (film.error || film.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) film.load();
    film.play().catch(reason => {
      if (request === version && reason.name !== 'AbortError') problem();
    });
  });
  film.addEventListener('play', () => {
    for (const other of films) if (other !== film && !other.paused) other.pause();
    sync();
  });
  for (const event of ['pause', 'ended', 'seeked']) film.addEventListener(event, sync);
  film.addEventListener('error', problem);
  film.querySelector('source:last-of-type')?.addEventListener('error', problem);
  sync();
  if (bar) bar.hidden = false;
  play.hidden = false;
}
