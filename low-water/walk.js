import {createView} from './view.js'
import {crossing} from './pier.js'
import {createSound} from './sound.js'

const byId = id => document.getElementById(id)
const game = byId('game'), canvas = byId('scene')
const walk = byId('walk'), label = byId('label'), keys = byId('keys')
const pause = byId('pause'), volume = byId('sound'), cc = byId('cc')
const caption = byId('caption'), ending = byId('ending')
const ctx = canvas.getContext('2d', {alpha:false})
const view = createView(), sound = createSound()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const touch = matchMedia('(pointer: coarse)')
const controls = new Set(), forward = ['KeyW', 'ArrowUp', 'Space']
const interval = .565
let mode = 'intro', paused = false, muted = false, captions = false
let moving = false, toggleWalk = false, finger = null, glance = 0
let audioRequest = 0, time = 0, lastFrame = null, frame, activeCaption = '', expires = 0
let distance, nextStep, steps, echoAt, echo, arrival, final, yaw, weight

function reset() {
  distance = steps = yaw = weight = 0
  nextStep = .13
  echo = 100
  echoAt = Infinity
  arrival = final = -1
  ending.textContent = ''
  say('')
}

function say(text, seconds = 1.6) {
  activeCaption = text
  expires = time + seconds
  const message = captions ? text : ''
  if (caption.textContent !== message) caption.textContent = message
}

function setCaptions(enable) {
  captions = enable
  cc.setAttribute('aria-pressed', String(captions))
  caption.textContent = captions && !paused ? activeCaption : ''
}

function beginAudio() {
  const token = ++audioRequest
  sound.start().then(ok => {
    if (ok || token !== audioRequest || muted) return
    muted = true
    volume.setAttribute('aria-pressed', 'false')
    sound.setMuted(true)
    setCaptions(true)
    say('Sound unavailable. Captions on.', 2)
  })
}

function updateUI() {
  game.dataset.mode = paused ? 'paused' : mode
  game.classList.toggle('moving', moving)
  pause.hidden = mode === 'intro' || mode === 'end'
  pause.setAttribute('aria-label', paused ? 'Resume' : 'Pause')
  pause.title = paused ? 'Resume (Escape)' : 'Pause (Escape)'
  label.textContent = paused ? 'Resume' : mode === 'end' ? 'Walk again'
    : toggleWalk ? 'Stop walking' : moving ? 'Release to stop' : 'Hold to walk'
  keys.textContent = paused ? 'The crossing is paused' : touch.matches
    ? 'Release to stop  ·  Drag to look' : 'Hold W, ↑ or Space  ·  Drag to look'
}

function hold(wanted) {
  const active = wanted && mode === 'play' && !paused
  if (moving === active) return
  moving = active
  echoAt = !moving && steps >= 3 ? time + .83 : Infinity
  updateUI()
}
function checkInput() {
  hold(finger !== null || toggleWalk || forward.some(code => controls.has(code)))
}
function clearInput() {
  controls.clear()
  toggleWalk = false
  finger = null
  glance = 0
  hold(false)
}

function resume() {
  paused = false
  lastFrame = null
  beginAudio()
  if (mode === 'play') say('Water laps against the pilings.')
  updateUI()
}
function suspend() {
  if (paused) return
  audioRequest++
  sound.pause()
  // Preserve a stop that actually happened, including at the landing. Merely
  // losing focus mid-stride must not count as a release to listen.
  const pending = echoAt
  clearInput()
  echoAt = pending
  say('')
  lastFrame = null
  if (mode === 'play' || mode === 'arrival') {
    paused = true
    updateUI()
  }
}
function startWalk() {
  if (mode === 'arrival') {
    if (paused) resume()
    return false
  }
  if (mode === 'end') return false
  if (mode === 'intro') mode = 'play'
  if (paused) resume()
  else beginAudio()
  return true
}
function toggle() {
  if (mode === 'end') {
    mode = 'intro'
    reset()
    updateUI()
    draw()
  } else if (startWalk()) {
    toggleWalk = !toggleWalk
    checkInput()
  }
}

let anchor = 0, replayPress = false
for (const target of [canvas, walk]) {
  target.addEventListener('contextmenu', e => e.preventDefault())
  target.addEventListener('pointerdown', e => {
    if (target === walk) replayPress = mode === 'end'
    if (e.button !== 0 || finger !== null || !startWalk()) return
    target.setPointerCapture(e.pointerId)
    finger = e.pointerId
    anchor = e.clientX
    toggleWalk = false
    checkInput()
  })
  target.addEventListener('pointermove', e => {
    if (finger !== e.pointerId) return
    glance = Math.max(-.62, Math.min(.62, (e.clientX - anchor) / canvas.clientWidth * 1.6))
  })
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    target.addEventListener(event, e => {
      if (e.pointerId !== finger) return
      finger = null
      glance = 0
      checkInput()
    })
  }
}
walk.addEventListener('click', e => {
  // A keyboard or assistive click uses a toggle so holding a key is optional.
  if ((mode === 'end' && replayPress) || e.detail === 0) toggle()
  replayPress = false
})
cc.addEventListener('click', () => setCaptions(!captions))
volume.addEventListener('click', () => {
  muted = !muted
  sound.setMuted(muted)
  volume.setAttribute('aria-pressed', String(!muted))
  if (!muted && !paused) beginAudio()
})
pause.addEventListener('click', () => paused ? resume() : suspend())
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  const {code, target} = e
  const utility = target === volume || target === cc || target === pause
  if (utility && (code === 'Enter' || code === 'Space')) return
  if (forward.includes(code) || code === 'ArrowLeft' || code === 'ArrowRight') {
    e.preventDefault()
    if (e.repeat || controls.has(code)) return
    if (forward.includes(code)) {
      if (mode === 'end') { toggle(); return }
      if (!startWalk()) return
      toggleWalk = false
    }
    controls.add(code)
    checkInput()
    return
  }
  if (e.repeat) return
  if (code === 'Enter') { e.preventDefault(); toggle() }
  if (code === 'Escape' && !pause.hidden) pause.click()
  if (code === 'KeyC') cc.click()
  if (code === 'KeyM') volume.click()
})
window.addEventListener('keyup', e => {
  controls.delete(e.code)
  checkInput()
})
window.addEventListener('blur', suspend)
window.addEventListener('pagehide', suspend)
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend() })

function advance(dt) {
  time += dt
  if (activeCaption && time >= expires) say('')
  const look = mode === 'play' ? glance + .49*(Number(controls.has('ArrowRight'))-Number(controls.has('ArrowLeft'))) : 0
  yaw += (Math.max(-.62,Math.min(.62,look)) - yaw) * Math.min(1,dt*6)
  weight += ((moving ? 1 : 0)-weight) * Math.min(1,dt*9)
  if (moving) {
    distance = Math.min(crossing, distance + dt)
    if (distance >= nextStep) {
      sound.step()
      nextStep += interval
      steps++
      say('Footsteps on wood.', .75)
      if (steps === 3 && !toggleWalk) label.textContent = 'Release to listen'
    }
    if (distance === crossing) {
      mode = 'arrival'
      arrival = time
      clearInput()
      updateUI()
    }
  }
  echo += dt
  if (time >= echoAt) {
    echoAt = Infinity
    steps = 0
    echo = 0
    sound.echo()
    say('One more step. Behind you.', 1.85)
  }
  if (mode === 'arrival') {
    if (final < 0 && time - arrival >= 2.6) {
      final = 0
      sound.bell()
      say('The ferry bell rings.', 2.8)
    } else if (final >= 0) {
      final += dt
      if (final >= 3.15) {
        mode = 'end'
        ending.textContent = 'The last ferry left at dusk.'
        updateUI()
      }
    }
  }
}

function draw() {
  const still = reduced.matches
  const phase = (distance-.13) * Math.PI / interval
  view.render({distance, yaw, time: still ? 0 : time, echo, final, still,
    bob: still ? 0 : -.023 * Math.cos(2*phase)*weight,
    sway: still ? 0 : .032 * Math.sin(phase)*weight})
  ctx.putImageData(frame, 0, 0)
}
function resize() {
  const aspect = canvas.clientWidth / Math.max(1,canvas.clientHeight)
  const h = Math.min(600, Math.round(Math.sqrt(156000 / Math.max(.1,aspect))))
  const w = Math.max(1,Math.round(h*aspect))
  canvas.width = w
  canvas.height = h
  frame = ctx.createImageData(w,h)
  view.resize(w,h,new Uint32Array(frame.data.buffer))
  draw()
}
function loop(now) {
  requestAnimationFrame(loop)
  if (document.hidden || paused || mode === 'end') { lastFrame = null; return }
  if (lastFrame === null) { lastFrame = now; return }
  const elapsed = now-lastFrame
  if (elapsed < (moving || mode === 'arrival' ? 32 : 48)) return
  lastFrame = now
  advance(Math.min(elapsed / 1000,.15))
  if (!reduced.matches || moving || Math.abs(yaw)>.0001 || mode === 'arrival' || echo <= 1.5 || controls.size) draw()
}
reset()
updateUI()
resize()
window.addEventListener('resize', resize)
reduced.addEventListener?.('change', draw)
requestAnimationFrame(loop)
