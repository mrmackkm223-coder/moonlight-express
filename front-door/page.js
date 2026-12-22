(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const phone = $("phone"), film = $("film"), act = $("act"), watch = $("watch"), expand = $("expand");
  function resetActor() {
    if (phone.contentWindow) phone.contentWindow.postMessage("front-door:reset","*");
  }
  function playMovie() {
    // Native, unobstructed movie controls remain usable when automatic playback is restricted.
    const playing = film.play();
    if (playing) playing.catch(() => { if (!film.hidden) film.controls = true; });
  }
  function showFilm(video) {
    const wasPlaying = !film.hidden;
    act.setAttribute("aria-pressed",String(!video));
    watch.setAttribute("aria-pressed",String(video));
    film.hidden = !video;
    phone.hidden = video;
    expand.hidden = video;
    if (video) {
      if (wasPlaying && film.readyState) film.currentTime=0;
      playMovie();
    } else {
      film.pause();
      if (film.readyState) film.currentTime = 0;
      if (wasPlaying) resetActor();
      else if (phone.contentWindow) phone.contentWindow.postMessage("front-door:tap","*");
      phone.focus({preventScroll:true});
    }
  }
  function reset() {
    if (film.hidden) resetActor();
    else {
      if (film.readyState) film.currentTime = 0;
      playMovie();
    }
  }
  function setSize(large) {
    if (!film.hidden) return;
    document.documentElement.classList.toggle("wide",large);
    expand.setAttribute("aria-pressed",String(large));
    expand.title = large ? "Return to preview" : "Expand actor screen";
    expand.setAttribute("aria-label",expand.title);
    expand.querySelector("path").setAttribute("d",large ?
      "M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5" :
      "M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5");
    if (large) phone.focus({preventScroll:true});
    else expand.focus({preventScroll:true});
  }
  act.addEventListener("click",() => showFilm(false));
  watch.addEventListener("click",() => showFilm(true));
  $("restart").addEventListener("click",reset);
  expand.addEventListener("click",()=>setSize(!document.documentElement.classList.contains("wide")));
  window.addEventListener("keydown",e => {
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key.toLowerCase()==="r"){e.preventDefault();reset();}
    if(e.key==="Escape" && document.documentElement.classList.contains("wide")) setSize(false);
  });
  window.addEventListener("message",e=>{
    if(e.source===phone.contentWindow && e.data==="front-door:return" && document.documentElement.classList.contains("wide")) setSize(false);
  });
  document.addEventListener("visibilitychange",()=>{ if (document.hidden) film.pause(); });
  window.addEventListener("pagehide",()=>film.pause());
})();
