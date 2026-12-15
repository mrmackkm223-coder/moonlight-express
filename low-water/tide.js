// The far shore is an angular panorama. The tide samples it in broken strips.
export const clamp = n => Math.max(0, Math.min(1, n))
export const rgb = (r, g, b) => 0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)
export function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

const rand = random(843)
const noise = Float32Array.from({length: 65536}, rand)
function field(x, y) {
  const i = Math.floor(x), j = Math.floor(y)
  const a = x - i, b = y - j
  const t = a * a * (3 - 2 * a), s = b * b * (3 - 2 * b)
  const p = (j & 255) * 256, q = ((j + 1) & 255) * 256
  const u = i & 255, v = (i + 1) & 255
  return ((1 - t) * noise[p + u] + t * noise[p + v]) * (1 - s)
    + ((1 - t) * noise[q + u] + t * noise[q + v]) * s
}

const span = 1920, scale = 540, high = 448
const sky = new Int32Array(span * high)
const moon = -0.435
export const beacon = 0.625
const m = Math.floor(span / 2 + moon * scale)
const l = Math.floor(span / 2 + beacon * scale)
function coastline() {
  const rng = random(5821)
  for (let x = 0; x < span; x++) {
    const dx = x - m, bx = Math.abs(x - l)
    const hill = 13 + field(x / 154, 1) * 36 + field(x / 28, 4) * 9 + field(x / 11, 3) * 2
    const island = Math.max(0, 36 - bx / 4) + field(x / 54, 40) * 14 + field(x / 12, 31) * 5
    const rocks = 42 - Math.max(0, bx - 13) * .63 + field(x / 8, 21) * 5
    const pines = Math.max(0, 1 - Math.abs(x - l - 88) / 68) * (8 + 26 * field(x / 37, 11))
      + Math.max(0, 1 - Math.abs(x - m + 111) / 104) * (18 + 19 * field(x / 54, 22))
    const forest = pines + (pines > 1 ? field(x / 4, 2) * 13 + rng() * 5 : 0)
    for (let y = 0; y < high; y++) {
      const dy = y - 121, d = Math.sqrt(dx * dx + dy * dy)
      const haze = Math.exp(-y / 94)
      const cloud = field(x / 158, y / 22) * 0.58 + field(x / 66, y / 9) * 0.25
        + field(x / 38, y / 3) * 0.11 + field(x / 15, y) * 0.06
      const wisp = clamp((cloud - .4) * 3)
      const silver = (1 - wisp * .55) * (27 * haze + 79 * Math.exp(-d / 66))
      const star = rng() > .9986 && y > 108 && y < 380 && wisp < .22 ? 70 * rng() : 0
      const v = star + (rng() - .5) * 4 - wisp * (10 + haze * 17)
      let r = 9 + 67 * haze + silver + v
      let g = 20 + 119 * haze + silver + v
      let b = 37 + 119 * haze + silver * .83 + v
      if (d < 24) {
        const dust = (field(x / 7, y / 8) * 12 + wisp * 58)
        r = 249 - dust; g = 248 - dust * .8; b = 216 - dust * .5
      }
      const mist = Math.exp(-y / 15) * 60 + (rng() - .5) * 3
      if (y < hill) { r = 53 + mist; g = 95 + mist; b = 110 + mist }
      if (y < island) { r = 23 + mist; g = 60 + mist; b = 73 + mist }
      if (y < rocks) { r = 13 + mist*.75; g = 37 + mist*.89; b = 48 + mist*.91 }
      if (y < forest) { r = 11 + mist * .64; g = 38 + mist * .74; b = 50 + mist * .72 }
      // Lantern room, gallery and tapered masonry on the headland.
      if ((bx < 8 - (y - 42) * .058 && y > 35 && y < 94)
        || (bx < 9 && y >= 91 && y < 95) || (bx < 6 && y >= 95 && y < 104)
        || (bx < 8 - (y - 104) && y >= 104) || (bx === 0 && y < 116 && y >= 95)
        || (Math.abs(x - l - 13) < 10 && y > 33 && y < 54 - Math.abs(x - l - 13) * .5)) {
        const moonlit = x < l && y < 90 && (y < 62 || y > 72) ? 26 : 0
        r = 14 + moonlit; g = 39 + moonlit; b = 52 + moonlit
        if ((bx <= 3 && y >= 96 && y < 103) || (x === l - 2 && y > 77 && y < 81)
          || (x > l + 10 && x < l + 14 && y > 40 && y < 45)) {
          r = 255; g = 196; b = 104
        }
      }
      const fade = clamp((high - 1 - y) / 75)
      sky[y * span + x] = rgb(Math.max(0, Math.min(255, 7+(r-7)*fade)), Math.min(255, 16+(g-16)*fade), Math.min(255, 29+(b-29)*fade))
    }
  }
}
coastline()

// Tiled height variations are sampled at two speeds to break up reflections.
const wave = new Float32Array(65536)
for (let i = 0; i < wave.length; i++) {
  const x = i & 255, y = i >> 8
  wave[i] = field(x / 24, y / 4) * .7 + field(x / 9, y / 2) * .3 - .5
}

export function drawTide(cam, pixels, lights) {
  const {w, h, cx, cy, f, yaw, eye, time, distance} = cam
  const cols = cam.cols, slope = cam.slope
  const sweep = Math.sin(time * .47 + 1.3)
  for (let x = 0; x < w; x++) {
    const u = (x - cx) / f
    cols[x] = Math.min(span - 1, Math.max(0, span / 2 + scale * (yaw + Math.atan(u))))
    slope[x] = scale / (f * Math.sqrt(1 + u * u))
    const dx = cols[x] - l
    const beam = dx * sweep > 0 ? .19 * Math.abs(sweep) * Math.exp(-Math.abs(dx) / 194) : 0
    for (let y = 0; y < cy; y++) {
      const v = Math.min(high - 1, ((cy - y) * slope[x]) | 0)
      const c = sky[v * span + cols[x]]
      if (beam > .01 && Math.abs(v - 99) < Math.abs(dx) * .103) {
        const a = beam * 255
        pixels[y * w + x] = rgb(Math.min(255, (c & 255) + a), Math.min(255, ((c >> 8) & 255) + a * .8),
          Math.min(255, ((c >> 16) & 255) + a * .55))
      } else pixels[y * w + x] = c
    }
  }
  const motion = (time * 12) | 0
  for (let y = cy; y < h; y++) {
    const dy = y + 1 - cy, z = (eye + 1.08) * f / dy
    const intensity = Math.min(1, 15 / z)
    const tint = .56 + .28 * (1 - intensity)
    const stretch = 36 * intensity + 7
    const walk = Math.floor((z + distance) * 17)
    const row = ((walk - motion) & 255) * 256, row2 = ((walk * 2 + (motion >> 1)) & 255) * 256
    const dx = z * 12 / f
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const sx = (x - cx) * dx
      const ripple = wave[row + ((sx + motion / 3) & 255)] + wave[row2 + ((sx * 2 - motion) & 255)] * .65
      const v = Math.min(high - 1, Math.abs(dy * slope[x] * .84 + ripple * stretch * 4) | 0)
      const u = Math.min(span - 1, Math.max(0, cols[x] + ((ripple * stretch) | 0)))
      const c = sky[v * span + u]
      const a = (ripple * 34 + noise[i & 65535] * 6) * intensity
      pixels[i] = rgb(Math.max(2, (c & 255) * tint + a),
        Math.max(7, ((c >> 8) & 255) * tint + 6 + a), Math.max(12, ((c >> 16) & 255) * tint + 10 + a))
    }
    for (const light of lights) {
      const diff = Math.abs(light.z - z)
      const spec = light.bright * 201 / (1 + diff * diff * .27 / (1 + z * .58))
      if (spec < 1) continue
      const jitter = wave[row + 42] * .45 + wave[row2 + 118] * .68
      const width = f / z * (.36 + Math.abs(jitter) * 1.3 + diff * .064)
      const centre = light.x + jitter * width * 1.8 + light.shift
      const x0 = Math.max(0, (centre - width * 2) | 0), x1 = Math.min(w, centre + width * 2)
      for (let x = x0; x < x1; x++) {
        const i = y * w + x, c = pixels[i], k = (x - centre) / width
        const a = (spec * (.58 + wave[row + (x & 255)] * 1.5 + jitter)) / (1 + 8 * k * k)
        if (a > 0) pixels[i] = rgb(Math.min(255, (c & 255) + a * 1.7),
          Math.min(244, ((c >> 8) & 255) + a * .8), Math.min(239, ((c >> 16) & 255) + a * .23))
      }
    }
  }
}
