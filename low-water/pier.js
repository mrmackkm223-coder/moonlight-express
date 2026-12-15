import {random, clamp} from './tide.js'

export const crossing = 36
const door = crossing + 3.35
const lamps = Array.from({length: 5}, (_, i) => ({x: i % 2 ? -1.29 : 1.29, z: 3.1 + i * 7.8, y: 2.18}))
const rng = random(8976)

// Hand-built grayscale materials. The grain follows each board's local UVs.
export const textures = Array.from({length: 6}, () => new Float32Array(16384))
for (let y = 0; y < 128; y++) {
  let grain = (rng() - .5) * .34
  const scratch = (y % 38 < 2 || y < 3) ? -.27 : 0
  for (let x = 0; x < 128; x++) {
    const i = y * 128 + x
    const rough = (rng() - .5)
    if (rng() < .065) grain = (rng() - .5) * .35
    const curl = Math.sqrt((x - 31) ** 2 * 2.7 + (y - 58) ** 2 * .24)
    const eye = Math.sin(curl * 1.7) * .28 * clamp(1 - curl / 17)
    const tread = y > 122 ? .16 : 0
    const wood = 1 + grain + eye + tread + scratch + rough * .28
    textures[0][i] = 1
    textures[1][i] = wood
    textures[2][x * 128 + y] = wood
    textures[3][i] = 1 + rough * .27
    textures[4][i] = .9 + rough * .23 + ((y % 13 === 0 || (x + 8 * Math.floor(y / 13)) % 16 === 0) ? -.42 : 0)
    textures[5][i] = .92 + rough * .14 + Math.sin((x + y) * .47) * .23
  }
}

// Each material has an ambient colour, texture, response to lamplight, and
// optional emission channel (1 for pier lamps, 2 for the bell house).
const timber = [0x1c343b, 2, .82], pitch = [0x101e27, 2, .42]
const beam = [0x172c33, 1, .75], iron = [0x101e25, 3, .26], copper = [0x44362c, 3, .97]
const hemp = [0x5b6861, 5, 1.1], tar = [0x1b2829, 5, .45]
const brass = [0x805420, 3, .85], coal = [0x0c1a23, 0, .12]
const glass = [0xffe496, 0, 0, 1], hot = [0xffffee, 0, 0, 1]
const warm = [0xffb143, 3, 0, 2], enamel = [0xbfb19a, 3, .72]
const clap = [0x46312e, 1, .69], roof = [0x182634, 4, .31]

function spill(x, y, z) {
  let light = 0
  for (const lamp of lamps) {
    const r = (x - lamp.x) ** 2 + (z - lamp.z) ** 2 + .51 * (y - lamp.y) ** 2
    light += 2.65 / (1.1 + r * 1.32) ** 1.32
  }
  return light
}

function vertex(p, u, v, response) {
  const [x, y, z] = p
  const near = ((z - door + .24) ** 2 + (y - 1.72) ** 2 * .54 + x * x * .34)
  return {x, y, z, u, v, a: spill(x, y, z) * response, b: 1.34 * response / (1.8 + near)}
}

export function makePier() {
  const faces = []
  const lights = lamps.map(l => ({...l, lamp: true}))
  const rng = random(726)
  let range = 64, bell = false
  function quad(a, b, c, d, mat, shade = 1, u = 1, v = 1) {
    const [col, texture, response, emit] = mat
    const pts = [vertex(a, 0, 0, response), vertex(b, u, 0, response),
      vertex(c, u, v, response), vertex(d, 0, v, response)]
    const mx = (a[0] + c[0]) / 2, mz = (a[2] + c[2]) / 2
    const radius = Math.hypot(a[0] - c[0], a[2] - c[2]) * .51
    faces.push({pts, mx, mz, radius, range, bell, emit, texture: textures[texture],
      r: (col >> 16) * shade, g: ((col >> 8) & 255) * shade, b: (col & 255) * shade})
  }
  function panel(x, y, z, w, h, mat, shade = 1) {
    const L = x - w / 2, R = x + w / 2
    quad([L,y+h,z], [R,y+h,z], [R,y,z], [L,y,z], mat, shade)
  }
  function slab(x, y, z, w, depth, mat, shade = 1) {
    const L = x - w / 2, R = x + w / 2, A = z - depth / 2, B = z + depth / 2
    quad([L,y,A], [R,y,A], [R,y,B], [L,y,B], mat, shade)
  }
  function box(x, y, z, w, h, depth, mat, shade = 1) {
    const L = x - w / 2, R = x + w / 2, A = z - depth / 2, B = z + depth / 2, top = y + h
    panel(x, y, A, w, h, mat, shade * .83)
    quad([L,top,B], [L,top,A], [L,y,A], [L,y,B], mat, shade * 1.06)
    quad([R,top,A], [R,top,B], [R,y,B], [R,y,A], mat, shade * .66)
    if (top < 1.8) slab(x, top, z, w, depth, mat, shade * 1.34)
    if (y > 1.28) slab(x, y, z, w, depth, mat, shade * .48)
  }
  function bevel(x, y, z, r, top, h, mat, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = (i - .5) * (2 * Math.PI / n), b = (i + .5) * (2 * Math.PI / n)
      const point = (q, radius, height) => [x + radius * Math.sin(q), height, z - radius * Math.cos(q)]
      quad(point(a,top,y+h), point(b,top,y+h), point(b,r,y), point(a,r,y), mat,
        mat[3] ? 1 : .8 + .4 * Math.cos(a + 1.5))
    }
  }
  function cord(x, z, sag, start, end, mat, thick) {
    const num = 9
    const pt = (i, side, top) => {
      const t = i / num
      return [x + side * thick * .55, start * (1-t) + end * t - sag * 4 * t * (1-t) + thick * top, z + 2.6 * t]
    }
    const s = Math.sign(x)
    for (let j = 0; j < num; j++) {
      quad(pt(j,-s,1), pt(j+1,-s,1), pt(j+1,-s,0), pt(j,-s,0), mat, .72)
      quad(pt(j,s,1), pt(j+1,s,1), pt(j+1,-s,1), pt(j,-s,1), mat, 1.1)
    }
  }

  // Deck, with individually worn planks, splinters and nail heads.
  for (let i = -6; i < 168; i++) {
    const z = i * .258, wide = z > door - 4.8
    const y = rng() * .014, w = (wide ? 5.8 : 2.72) + rng() * .087
    const mat = [rng() < .69 ? 0x42525a : 0x524f4a, 1, 1.24]
    const shade = .69 + .42 * rng()
    const center = (rng() - .5) * .04
    for (let j = 0; j < 3; j++) {
      const a = center + (j / 3 - .5) * w, b = a + w / 3
      const t = .119 + rng() * .003
      quad([a,y,z-t], [b,y,z-t], [b,y,z+t], [a,y,z+t], mat, shade, .73)
    }
    panel(center, y - .08, z - .121, w, .08, pitch, .56)
    range = 7
    for (const s of [-1, 1]) {
      const x = s * (.96 + rng() * .04)
      slab(x, y + .001, z - .05, .042, .042, iron, .58)
      slab(x, y + .002, z - .047, .021, .018, enamel, .43)
      if (rng() < .46) slab(x * .87, y + .004, z + .061, .15 + rng() * .4, .012 + .02 * rng(), pitch, .67)
    }
    range = 64
  }
  for (const s of [-1, 1]) {
    const x = s * 1.34
    for (let i = -2; i <= 13; i++) {
      const z = 3.1 + 2.6 * i
      const lamp = lamps.some(l => Math.abs(l.z - z) < .01 && l.x * s > 0)
      const height = 1.03 + rng() * .16
      const r = .105 + rng() * .022
      box(x, -1.16, z, 2*r, height + 1.16, 2*r, timber, .8 + .57 * rng())
      box(x, height - .09, z, 2*r+.035, .074, 2*r+.035, iron)
      range = 19
      for (let k = 0; k < 3; k++) box(x, .728 + k*.057, z, 2*r+.047, .047, 2*r+.047, hemp, .81)
      box(x, .047, z, 2*r+.035, .09, 2*r+.035, iron)
      panel(x, .34, z-r-.006, .066, .06, iron)
      if (i < 13) cord(x, z, .17 + rng() * .165, .795, .795, hemp, .055)
      range = 64
      if (lamp) {
        const u = 1.29 * s
        box(s * 1.55, -.85, z, .159, 3.57, .159, pitch)
        box(s * 1.55, 2.63, z, .225, .117, .225, copper)
        box(s * 1.29, 2.53, z, .74, .08, .102, iron)
        box(u, 2.354, z, .05, .22, .05, iron)
        bevel(u, 2.325, z, .228, .077, .103, copper)
        bevel(u, 2.296, z, .225, .23, .03, iron)
        bevel(u, 2.015, z, .137, .166, .29, glass)
        panel(u, 2.041, z - .157, .09, .222, hot)
        bevel(u, 1.963, z, .13, .182, .064, copper)
        bevel(u, 1.93, z, .076, .127, .04, iron)
        range = 17
        for (let k = -1; k <= 1; k += 2) {
          box(u + k * .112, 2.008, z - .113, .02, .295, .022, iron)
        }
        box(s*1.55, 1.53, z, .173, .09, .173, copper)
        range = 64
      }
    }
  }

  // Old piles and tide marks off the pier, in uneven pairs and clusters.
  for (let i = 0; i < 26; i++) {
    const x = (i % 2 ? 1 : -1) * (5.9 + rng() * 22), z = 8 + rng() * 69
    const high = rng() * 2 + .4
    box(x, -1.14, z, .34, high, .34, pitch)
    box(x + .38, -1.14, z + .23, .21, high * .73, .23, timber)
    box(x, high - 1.4, z, .374, .12, .374, hemp, .7)
    box(x, -1.11, z - .15, .45, .56, .38, iron, .78)
  }

  // Three lit channel marks on iron floats.
  for (const [x,z] of [[-5.21,7.75], [6.61,16.8], [-5.65,27.9]]) {
    const rust = [0x7f3223, 3, 0]
    bevel(x,-1.09,z,.48,.44,.25,rust)
    bevel(x,-.84,z,.44,.175,.21,iron)
    bevel(x,-.63,z,.172,.141,.47,rust)
    bevel(x,-.38,z,.173,.169,.133,enamel)
    bevel(x,-.16,z,.23,.23,.057,iron)
    bevel(x,-.11,z,.104,.105,.246,glass)
    bevel(x,.13,z,.168,.02,.118,iron)
    lights.push({x,z,y:.04, lamp:true, marker:true})
  }
  // Bell house and ferry landing.
  const Z = door
  box(0, .01, Z + 1.71, 4.51, 3.24, 3.45, pitch)
  for (let i = 0; i < 26; i++) {
    panel(0, .04 + i * .177, Z - .034, i < 18 ? 4.47 : (26 - i) * .552, .162, clap, .7 + rng() * .56)
  }
  for (const s of [-1, 1]) {
    const peak = 4.93
    quad([0,peak,Z-.81], [2.73*s,3.12,Z-.81], [2.73*s,3.12,Z+4], [0,peak,Z+4], roof, 1, 2, 2.4)
    quad([0,peak,Z-.82], [2.77*s,3.12,Z-.82], [2.77*s,2.92,Z-.82], [0,peak-.2,Z-.82], beam)
    quad([0,peak-.2,Z-.82], [2.77*s,2.92,Z-.82], [2.77*s,2.92,Z+.1], [0,peak-.2,Z+.1], pitch, .67)
    box(s * 2.17, .01, Z - .12, .187, 3.15, .208, timber)
    box(s * .81, .02, Z - .13, .15, 2.57, .16, beam)
    box(s * 2.07, .01, Z - .68, .17, 3.22, .17, pitch)
    const x = 1.48 * s
    box(x, .84, Z - .09, 1.05, 1.57, .21, timber)
    for (let row = 0; row < 3; row++) for (let col = -1; col <= 1; col++) {
      panel(x + col * .298, .943 + row * .454, Z - .205, .253, .408, warm, .68 + rng() * .34)
    }
    box(x, .785, Z - .177, 1.15, .083, .3, beam)
    lights.push({x, y: 1.693, z: Z - .28})
    for (let i = 0; i < 4; i++) box(s*2.78, -1.24, Z-4.54+i*2.66, .23, 2.27, .23, timber)
  }
  box(0, 2.6, Z-.14, 4.24, .185, .29, beam)
  box(0, .02, Z-.13, 1.5, 2.59, .23, coal)
  for (let i = 0; i < 9; i++) panel((i - 4) * .155, .11, Z - .254, .148, 2.31, timber, .68 + rng()*.39)
  box(0, .16, Z-.24, 1.46, .144, .124, beam)
  box(0, 2.27, Z-.24, 1.46, .134, .124, beam)
  box(.55, .89, Z-.29, .13, .097, .154, brass)
  // Painted FERRY board.
  box(0, 2.7, Z-.43, 1.92, .53, .14, iron)
  panel(0, 2.745, Z-.504, 1.79, .426, enamel)
  const sign = ['1111011110111001110010001','1000010000100101001010001','1110011100111001110001010','1000010000101001010000100','1000011110100101001000100']
  for (let i = 0; i < 5; i++) for (let j = 0; j < sign[i].length; j++) {
    if (sign[i][j] === '1') panel((j-12)*.064, 3.04-i*.058, Z-.514, .065, .059, pitch, .51)
  }
  box(1.4, 3.64, Z+1.3, .54, 1.61, .56, clap)
  box(1.4, 5.22, Z+1.3, .61, .112, .65, iron)
  box(0, 4.84, Z+.5, .07, 1.4, .08, iron)
  quad([0,6.21,Z+.5], [-1,6.01,Z+.44], [-.91,5.94,Z+.44], [0,5.75,Z+.5], clap, 1.55)
  box(0, 2.516, Z-.61, .19, .179, .23, brass)
  bell = true
  bevel(0, 2.32, Z-.667, .245, .097, .232, brass)
  bevel(0, 2.032, Z-.667, .299, .245, .29, brass)
  bevel(0, 1.958, Z-.667, .368, .299, .081, brass)
  bevel(0, 1.928, Z-.667, .368, .368, .035, copper)
  box(0, 1.802, Z-.667, .103, .155, .103, copper)
  box(0, 1.09, Z-.667, .031, .79, .031, hemp)
  box(0, 1.08, Z-.667, .058, .116, .058, tar)
  return {faces, lights}
}
