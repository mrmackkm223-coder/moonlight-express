import {clamp, random, drawTide, rgb, beacon} from './tide.js'
import {makePier} from './pier.js'

// Software 3D, including perspective-correct UVs and a reciprocal depth buffer.
// Each fragment is a native low-resolution pixel, including on high-DPI screens.
function triangle(view, a, b, c, face, fog, light) {
  if (a.y > b.y) [a, b] = [b, a]
  if (a.y > c.y) [a, c] = [c, a]
  if (b.y > c.y) [b, c] = [c, b]
  const {w, h, pixels, zbuf} = view
  const start = Math.max(0, Math.ceil(a.y)), end = Math.min(h, c.y)
  if (start >= end) return
  const ax = b.x - a.x, ay = b.y - a.y, bx = c.x - a.x, by = c.y - a.y
  const area = ax * by - bx * ay
  if (Math.abs(area) < .005) return
  const long = bx / by, low = ax / ay, high = (c.x - b.x) / (c.y - b.y)
  const dx1 = by / area, dx2 = -ay / area, dy1 = -bx / area, dy2 = ax / area
  const iz = (b.q-a.q) * dx1 + (c.q-a.q) * dx2
  const iu = (b.u-a.u) * dx1 + (c.u-a.u) * dx2
  const iv = (b.v-a.v) * dx1 + (c.v-a.v) * dx2
  const il = (b.l-a.l) * dx1 + (c.l-a.l) * dx2
  const tex = face.texture
  const tint = (1 - fog) * light
  const r = face.r * tint, g = face.g * tint, blue = face.b * tint
  const fr = 74 * fog, fg = 128 * fog, fb = 141 * fog
  for (let y = start; y < end; y++) {
    const x1 = a.x + long * (y - a.y)
    const x2 = y < b.y ? a.x + low * (y - a.y) : b.x + high * (y - b.y)
    const left = Math.max(0, Math.ceil(Math.min(x1, x2))), right = Math.min(w, Math.max(x1, x2))
    if (left >= right) continue
    const s = (left-a.x)*dx1 + (y-a.y)*dy1, t = (left-a.x)*dx2 + (y-a.y)*dy2
    let q = a.q + (b.q - a.q) * s + (c.q - a.q) * t
    let u = a.u + (b.u - a.u) * s + (c.u - a.u) * t
    let v = a.v + (b.v - a.v) * s + (c.v - a.v) * t
    let l = a.l + (b.l - a.l) * s + (c.l - a.l) * t
    for (let x = left, i = y*w + x; x < right; x++, i++, q+=iz, u+=iu, v+=iv, l+=il) {
      if (q <= zbuf[i]) continue
      zbuf[i] = q
      const d = 1/q, k = tex[((v*d & 127) << 7) + (u*d & 127)]
      const glow = (1-fog) * l
      pixels[i] = rgb(Math.min(255, fr + k * (r + glow * 203)),
        Math.min(255, fg + k * (g + glow * 104)), Math.min(255, fb + k * (blue + glow * 33)))
    }
  }
}

function bloom(view, x, y, size, value, warm = true) {
  if (size <= 0 || value <= 0) return
  const {w, h, pixels} = view
  const x0 = Math.max(0, Math.ceil(x - size)), x1 = Math.min(w, x + size)
  const y0 = Math.max(0, Math.ceil(y - size)), y1 = Math.min(h, y + size)
  const rr = 1 / (size * size)
  for (let j = y0; j < y1; j++) {
    const dy = (j - y) * (j - y)
    for (let k = x0, i = j*w+x0; k < x1; k++, i++) {
      const d = ((k-x)*(k-x)+dy)*rr
      if (d > 1) continue
      const c = pixels[i], v = value * (1-d) * (1-d) / (1 + d*14)
      pixels[i] = rgb(Math.min(255, (c & 255) + v), Math.min(255, ((c >> 8) & 255) + v * (warm ? .56 : .94)),
        Math.min(255, ((c >> 16) & 255) + v * (warm ? .14 : .79)))
    }
  }
}

const rng = random(2145)
const grain = Int8Array.from({length:65536}, () => (rng()-.5) * 10)
export function createView() {
  const {faces, lights} = makePier()
  let view
  const projected = Array.from({length:4}, () => ({}))
  function resize(w, h, pixels) {
    const edge = new Float32Array(w*h)
    for (let i = 0; i < edge.length; i++) {
      const x = (i%w)/w-.5, y = (i/w|0)/h-.5
      edge[i] = 1 - .45 * (x*x + y*y) - 3.5*x*x*y*y
    }
    view = {w, h, pixels, zbuf:new Float32Array(w*h), cols:new Int32Array(w), edge,
      slope:new Float32Array(w), cx:w / 2, f: Math.min(w*.87,h*.96)}
  }
  function render({distance = 0, yaw = 0, pitch = 0, time = 0, bob = 0, sway = 0,
    echo = 100, final = -1, still = false}) {
    const {w,h,cx,f,zbuf,pixels,edge} = view
    const arrival = clamp((distance-30)/6)
    const cy = Math.round(h*.46 + f*(pitch + .22*arrival*arrival*(3-2*arrival))), eye = 1.535 + bob
    const si = Math.sin(yaw), co = Math.cos(yaw)
    const pulse = clamp((echo-.04) / .14) * clamp(1 - (echo-.18) / 1.08) ** 2
    const lamps = (1 - pulse * .77) * (1 + .022*Math.sin(time*5.1) + .016*Math.sin(time*8.8))
    const house = (1 - .92 * clamp((final - 1.76)*2.35)) * (1 - .31*pulse)
    const angle = final < 0 || still ? 0 : Math.sin(final * 5.7) * .63 * Math.exp(-final*1.32)
    const ca = Math.cos(angle), sa = Math.sin(angle)
    Object.assign(view, {yaw, cy, eye, time, distance})
    const glows = []
    for (const l of lights) {
      const dx = l.x - sway, dz = l.z - distance, z = co*dz + si*dx
      if (z < .1) continue
      const x = cx + f * (co*dx - si*dz) / z, y = cy + f * (eye-l.y) / z
      const bright = l.lamp ? lamps : house
      const shift = l.lamp && !l.marker ? Math.sign(l.x)*f*.56/z : 0
      glows.push({x,y,z,bright,shift,lamp:l.lamp})
    }
    drawTide(view, pixels, glows)
    zbuf.fill(0)
    for (const face of faces) {
      const dx = face.mx - sway, dz = face.mz - distance
      const z = co*dz + si*dx
      if (z + face.radius < .1 || z - face.radius > face.range
        || Math.abs(co*dx - si*dz) > cx / f * (z + face.radius) + face.radius + .8) continue
      let top = h, bottom = 0, left = w, right = 0, skip = false
      for (let j = 0; j < 4; j++) {
        const p = face.pts[j], q = projected[j]
        const px = (face.bell ? ca*p.x - sa*(p.y-2.55) : p.x) - sway
        const py = face.bell ? sa*p.x + ca*(p.y-2.55)+2.55 : p.y
        const pz = p.z - distance
        const depth = si*px + co*pz
        if (depth < .06) { skip = true; break }
        q.q = 1 / depth
        q.x = cx + f * (co*px - si*pz) * q.q
        q.y = cy + f * (eye-py) * q.q
        q.u = p.u * q.q * 127.99; q.v = p.v * q.q * 127.99
        q.l = p.a * lamps + p.b * house
        left = Math.min(left,q.x); right = Math.max(right,q.x)
        top = Math.min(top,q.y); bottom = Math.max(bottom,q.y)
      }
      if (skip || left >= w || right <= 0 || top >= h || bottom <= 0) continue
      const fog = Math.min(.94, 1 - Math.exp(-Math.max(0,z-1.8) * (face.emit ? .011 : .026)))
      const light = face.emit === 1 ? lamps : face.emit === 2 ? house : 1
      triangle(view, projected[0], projected[1], projected[2], face, fog, light)
      triangle(view, projected[0], projected[2], projected[3], face, fog, light)
    }
    for (const g of glows) {
      const {x,y,z,bright,lamp} = g
      const radius = f/z
      if (x < -radius || x > w + radius || radius > f*2) continue
      bloom(view, x, y, radius * (lamp ? 1.18 : 2.06), bright * (lamp ? 146 : 89))
      bloom(view, x, y, 3 + radius * (lamp ? .42 : .79), bright * (lamp ? 93 : 49))
      if (lamp && z < 11) {
        for (let j = 1; j <= 9; j++) {
          const dx = Math.sin(j*3.6 + time*.74)*.37, dy = Math.sin(j*12 + time*1.64)*.29
          bloom(view, x + radius * dx, y + radius * dy, 1.5, bright*136)
        }
      }
    }
    const bx = Math.tan(beacon-yaw)
    const lx = Math.round(cx + f * bx), ly = Math.round(cy - .183*f*Math.sqrt(1+bx*bx))
    if (lx > 0 && lx < w && ly >= 0 && !zbuf[ly*w+lx]) {
      bloom(view, lx, ly, .075*f, 67 + 41*Math.cos(.47*time+1.3), false)
    }
    const k = (time * 15 | 0) * 1937
    for (let i = 0; i < pixels.length; i++) {
      const v = edge[i], c = pixels[i], n = grain[(i+k) & 65535]
      pixels[i] = rgb(Math.min(255,Math.max(0,(c & 255)*v+n)), Math.min(255,Math.max(0,((c>>8)&255)*v+n)),
        Math.min(255,Math.max(0,((c>>16)&255)*v+n)))
    }
  }
  return {render, resize}
}
