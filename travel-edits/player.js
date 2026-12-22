(() => {
  'use strict';
  const films = [...document.querySelectorAll('video')];
  const story = document.querySelector('#feature');
  const navigation = document.querySelector('.chapters');
  const chapters = [...navigation.querySelectorAll('button[data-seek]')];
  const status = document.querySelector('#play-status');
  let selected = null;
  let pendingSeek = null;

  function markChapter() {
    const time = story.currentTime + 0.003;
    const active = chapters.filter(button => Number(button.dataset.seek) <= time).pop();
    for (const button of chapters) {
      if (button === active && !story.ended) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function pauseOthers(film) {
    for (const other of films) {
      if (other !== film) other.pause();
    }
  }

  function reveal(film) {
    const button = film.parentElement.querySelector('.start');
    const focused = button === document.activeElement;
    button.hidden = true;
    film.controls = true;
    if (focused) film.focus({preventScroll:true});
  }

  function fail(film) {
    if (selected !== film) return;
    reveal(film);
    status.textContent = film.error
      ? 'This video could not load. Try refreshing the page, or open the transcript below.'
      : 'Use the play button in the video controls to start playback.';
  }

  function start(film, target) {
    selected = film;
    status.textContent = '';
    pauseOthers(film);
    reveal(film);
    if (film === story && target !== undefined) {
      if (film.readyState >= 1) {
        film.currentTime = target;
        pendingSeek = null;
      } else {
        pendingSeek = target;
      }
      film.scrollIntoView({block:'nearest'});
    }
    const playing = film.play();
    if (playing) playing.catch(error => {
      if (error.name !== 'AbortError') fail(film);
    });
  }

  for (const film of films) {
    const button = film.parentElement.querySelector('.start');
    button.addEventListener('click', () => start(film));
    film.addEventListener('play', () => {
      if (film.paused) return;
      selected = film;
      status.textContent = '';
      pauseOthers(film);
      reveal(film);
    });
    film.addEventListener('error', () => fail(film));
    // A failed phone file still has a playable full-width fallback.
    film.querySelector('source:last-of-type').addEventListener('error', () => fail(film));
    film.controls = false;
    button.hidden = false;
  }

  story.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) {
      story.currentTime = pendingSeek;
      pendingSeek = null;
    }
  });
  story.addEventListener('timeupdate', markChapter);
  story.addEventListener('ended', markChapter);
  for (const button of chapters) {
    button.addEventListener('click', () => {
      const second = Number(button.dataset.seek);
      start(story, second ? second + 0.02 : 0);
    });
  }
  const credits = document.querySelector('#sources');
  const creditLink = document.querySelector('#credit-link');
  const checkCredits = () => {
    if (location.hash === '#sources') credits.open = true;
  };
  creditLink.addEventListener('click', () => { credits.open = true; });
  window.addEventListener('hashchange', checkCredits);
  checkCredits();
  navigation.hidden = false;
})();
