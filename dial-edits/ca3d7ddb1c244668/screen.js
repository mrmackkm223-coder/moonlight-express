'use strict';
const video = document.getElementById('scene');
const nav = document.getElementById('points');
const statusLine = document.getElementById('message');
const buttons = [...nav.querySelectorAll('button')];
const describe = text => {
  statusLine.textContent = text;
  statusLine.hidden = !text;
};
let active = -1;
function showPosition() {
  const time = video.currentTime;
  let next = 0;
  buttons.forEach((btn, i) => { if (time >= Number(btn.dataset.seconds)) next = i; });
  if (next === active) return;
  active = next;
  buttons.forEach((btn,i) => {
    if (i === next) btn.setAttribute('aria-current','true');
    else btn.removeAttribute('aria-current');
  });
}
function failed() {
  nav.hidden = true;
  describe('The video couldn’t load. You can open the MP4 below or read the scene notes.');
}
function loaded() {
  if (video.error) return failed();
  nav.hidden = false;
  describe('');
  showPosition();
}
for (const button of buttons) {
  button.addEventListener('click',async () => {
    if (video.error) return failed();
    try {
      video.currentTime = Number(button.dataset.seconds);
      showPosition();
      await video.play();
    } catch (e) {
      if (video.error) failed();
      else if (e.name !== 'AbortError') describe('Press play on the video to start at this point.');
    }
  });
}
video.addEventListener('playing',() => describe(''));
video.addEventListener('loadedmetadata',loaded);
video.addEventListener('error',failed);
video.addEventListener('timeupdate',showPosition);
video.addEventListener('seeked',showPosition);
if (video.error) failed();
else if (video.readyState >= 1) loaded();
