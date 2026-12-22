(() => {
  'use strict';
  const players = [...document.querySelectorAll('video')];
  const film = document.querySelector('#feature');
  const chapters = document.querySelector('.chapters');
  const buttons = [...chapters.querySelectorAll('button[data-seek]')];
  const status = document.querySelector('#play-status');
  let active = null;
  let target = null;
  let turn = 0;

  function mark() {
    const now = film.currentTime + .003;
    const current = buttons.filter(button => Number(button.dataset.seek) <= now).pop();
    for (const button of buttons) {
      if (button === current && !film.ended) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }
  function pauseOthers(player) {
    for (const other of players) if (other !== player && !other.paused) other.pause();
  }
  function reveal(player) {
    const button = player.parentElement.querySelector('.start');
    const focus = button === document.activeElement;
    button.hidden = true;
    player.controls = true;
    player.tabIndex = 0;
    if (focus) player.focus({preventScroll:true});
  }
  function fail(player, mediaUnavailable = false) {
    if (player !== active) return;
    reveal(player);
    status.classList.add('playback-failure');
    status.textContent = mediaUnavailable || player.error
      ? 'The video couldn’t load. You can read the transcript below or try again in a moment.'
      : 'Press play in the video controls to continue.';
    const figure = player.closest('figure');
    if (figure) figure.appendChild(status);
    else document.querySelector('#story').insertBefore(status, chapters);
  }
  function begin(player, second) {
    active = player;
    const id = ++turn;
    status.classList.remove('playback-failure');
    status.textContent = '';
    pauseOthers(player);
    reveal(player);
    if (player === film && Number.isFinite(second)) {
      if (player.readyState >= 1) {
        player.currentTime = second;
        target = null;
      } else target = second;
      player.scrollIntoView({block:'nearest'});
    }
    const result = player.play();
    if (result && result.catch) result.catch(error => {
      if (turn === id && error.name !== 'AbortError') fail(player, error.name === 'NotSupportedError');
    });
  }
  for (const player of players) {
    const button = player.parentElement.querySelector('.start');
    button.addEventListener('click', () => begin(player));
    player.addEventListener('play', () => {
      if (player.paused) return;
      active = player;
      status.classList.remove('playback-failure');
      status.textContent = '';
      pauseOthers(player);
      reveal(player);
    });
    player.addEventListener('error', () => fail(player, true));
    player.querySelector('source:last-of-type').addEventListener('error', () => fail(player, true));
    player.controls = false;
    player.tabIndex = -1;
    button.hidden = false;
  }
  film.addEventListener('loadedmetadata', () => {
    if (target !== null) {
      film.currentTime = target;
      target = null;
    }
  });
  film.addEventListener('timeupdate', mark);
  film.addEventListener('ended', mark);
  for (const button of buttons) {
    const desired = Number(button.dataset.seek);
    button.addEventListener('click', () => begin(film, desired ? desired + .018 : 0));
  }
  const credits = document.querySelector('#sources');
  const jump = document.querySelector('#credit-link');
  function expandCredits() {
    if (location.hash === '#sources') credits.open = true;
  }
  jump.addEventListener('click', () => { credits.open = true; });
  window.addEventListener('hashchange', expandCredits);
  expandCredits();
  chapters.hidden = false;
})();
