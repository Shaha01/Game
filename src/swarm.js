// Рой: каждая пчела живёт сама. Свободные идут за курсором, гружёные сами летят к сотам.
import * as THREE from 'three'
import { B } from './config.js'
import { actorMaterial } from './world.js'

export const NONE = 0, FLY = 1, DAZED = 2, LETTER = 3, LEAVE = 4
const CAP = 1000
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))

export class Swarm {
  constructor(scene, bodyGeo, wingGeo) {
    this.n = CAP
    const f = k => new Float32Array(CAP * k)
    this.pos = f(3); this.vel = f(3); this.dir = f(3); this.off = f(3); this.goal = f(3)
    this.st = new Uint8Array(CAP)
    this.job = new Uint8Array(CAP)      // 1 = несёт нектар домой
    this.load = f(1); this.timer = f(1); this.life = f(1); this.ph = f(1); this.agil = f(1); this.size = f(1); this.age = f(1)
    this.lifeK = 1
    this.center = new THREE.Vector3(0, 1.5, 2)
    this.time = 0
    this.reset()

    const aInfo = new THREE.InstancedBufferAttribute(f(3), 3).setUsage(THREE.DynamicDrawUsage) // взмах, груз, фаза
    this.info = aInfo.array
    this.aInfo = aInfo
    this.uTime = { value: 0 }
    const mk = (geo, wings) => {
      const g = geo.clone()
      g.setAttribute('aInfo', aInfo)
      const mat = actorMaterial(wings ? { side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false } : {})
      const base = mat.onBeforeCompile
      mat.onBeforeCompile = s => {
        base(s)
        s.uniforms.uT = this.uTime
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec3 aInfo; uniform float uT; varying float vLoad; varying float vBack;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vLoad = aInfo.y; vBack = smoothstep(.0, -.05, position.z);
            ${wings ? `float a = (sin(uT * 58. + aInfo.z * 40.) * .85 + .25) * aInfo.x - (1. - aInfo.x) * .1;
            float sx = sign(position.x); vec2 q = vec2(abs(position.x) * mix(.5, 1., aInfo.x), position.y - .024);
            transformed.xy = vec2(sx * (q.x * cos(a) - q.y * sin(a)), .024 + q.x * sin(a) + q.y * cos(a));`
              : 'transformed *= 1. + vLoad * vBack * .22;'}`)
          .replace('vWP = (modelMatrix * vec4(transformed, 1.)).xyz;', 'vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;')
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vLoad; varying float vBack;')
          .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * .28 + vec3(1., .5, .05) * vLoad * vBack * .75;\n#include <opaque_fragment>`)
      }
      mat.customProgramCacheKey = () => 'bee' + wings
      const m = new THREE.InstancedMesh(g, mat, CAP)
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    this.body = mk(bodyGeo, false)
    this.wings = mk(wingGeo, true)
    this.wings.instanceMatrix = this.body.instanceMatrix
    this.wings.renderOrder = 3

    // мягкие тени на полу: по ним видно, где рой в глубине зала
    const sg = new THREE.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2)
    this.aShade = new THREE.InstancedBufferAttribute(f(1), 1).setUsage(THREE.DynamicDrawUsage)
    sg.setAttribute('aShade', this.aShade)
    this.shadow = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float aShade; varying float vS; varying vec2 vU; void main(){ vS=aShade; vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float vS; varying vec2 vU; void main(){ gl_FragColor=vec4(0.03,0.,0.,vS*smoothstep(.5,.05,length(vU))); }',
    }), CAP)
    this.shadow.frustumCulled = false
    this.shadow.renderOrder = 1
    scene.add(this.shadow)
  }

  reset() {
    this.st.fill(NONE); this.job.fill(0); this.load.fill(0)
    this.lost = 0; this.born = 0
    for (let i = 0; i < CAP; i++) {
      const u = rnd(-1, 1), a = rnd(Math.PI * 2), r = Math.cbrt(Math.random()), q = Math.sqrt(1 - u * u)
      this.off.set([q * Math.cos(a) * r, u * r, q * Math.sin(a) * r], i * 3)
      this.ph[i] = Math.random()
      this.agil[i] = rnd(3.2, 8.5)
      this.size[i] = rnd(0.86, 1.08)
      this.dir[i * 3 + 2] = 1
    }
  }

  spawn(x, y, z, state = FLY) {
    for (let i = 0; i < CAP; i++) {
      if (this.st[i] !== NONE) continue
      this.st[i] = state
      this.job[i] = 0; this.load[i] = 0; this.timer[i] = 0; this.life[i] = 0
      this.pos.set([x, y, z], i * 3)
      this.vel.set([rnd(-1, 1), rnd(-0.4, 1), rnd(0, 1.5)], i * 3)
      return i
    }
    return -1
  }

  /** Новые пчёлы выходят из сот. */
  hatch(k) {
    let made = 0
    while (made < k && this.alive() < B.maxBees) {
      const i = this.spawn(rnd(-0.8, 0.8), rnd(1.9, 2.5), 0.35)
      if (i < 0) break
      made++
    }
    this.born += made
    return made
  }

  setVisible(v) { this.body.visible = this.wings.visible = v }

  alive() { let c = 0; for (let i = 0; i < CAP; i++) if (this.st[i] === FLY || this.st[i] === DAZED) c++; return c }

  near(p, r) {
    let c = 0
    const r2 = r * r, P = this.pos
    for (let i = 0; i < CAP; i++) {
      if (this.st[i] !== FLY) continue
      const x = P[i * 3] - p.x, y = P[i * 3 + 1] - p.y, z = P[i * 3 + 2] - p.z
      if (x * x + y * y + z * z < r2) c++
    }
    return c
  }

  /** Забирает k ближайших пчёл насовсем (укус, язык геккона). */
  take(p, r, k) {
    const c = []
    for (let i = 0; i < CAP; i++) {
      if (this.st[i] !== FLY) continue
      const d = Math.hypot(this.pos[i * 3] - p.x, this.pos[i * 3 + 1] - p.y, this.pos[i * 3 + 2] - p.z)
      if (d < r) c.push([d, i])
    }
    c.sort((a, b) => a[0] - b[0])
    const hit = c.slice(0, k)
    for (const [, i] of hit) { this.st[i] = NONE; this.lost++ }
    return hit.length
  }

  daze(i, dx, dy, dz, f) {
    this.st[i] = DAZED
    this.life[i] = B.dazedLife * this.lifeK * rnd(0.85, 1.15)
    this.age[i] = 0
    this.timer[i] = 0
    this.vel[i * 3] = dx * f; this.vel[i * 3 + 1] = Math.abs(dy) * f * 0.5 + 0.8; this.vel[i * 3 + 2] = dz * f
  }

  /** Фронт волны прошёл от r0 до r1. Возвращает, сколько пчёл упало. */
  hitByWave(w, r0, r1, tight, s, shelter) {
    let fell = 0
    const P = this.pos
    for (let i = 0; i < CAP; i++) {
      if (this.st[i] !== FLY) continue
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]
      const dx = x - w.x, dy = y - w.y, dz = z - w.z
      const d = Math.hypot(dx, dy, dz)
      if (d < r0 || d >= r1) continue
      if (Math.hypot(x - shelter.x, y - shelter.y, z - shelter.z) < shelter.r) continue
      const k = 1 - 0.65 * d / w.range
      const ball = tight && Math.hypot(x - this.center.x, y - this.center.y, z - this.center.z) < 0.75
      const q = 1 / (d + 0.05)
      if (Math.random() < w.power * k * s.daze * (ball ? B.tightDaze : 1)) {
        this.daze(i, dx * q, dy * q, dz * q, rnd(1, 2.4))
        fell++
      } else {
        const f = w.power * k * (ball ? 1.5 : 6)
        this.vel[i * 3] += dx * q * f; this.vel[i * 3 + 1] += dy * q * f + 0.3 * f; this.vel[i * 3 + 2] += dz * q * f
      }
    }
    return fell
  }

  /**
   * g: { target, tight, stats, foods, onHoney(units), onPick(n), ground(x,y,z), comb, onLost }
   */
  update(dt, g) {
    this.time += dt
    this.uTime.value = this.time
    const { pos: P, vel: V, off: O, dir: D } = this
    const T = this.time
    const tight = g.tight
    this.lifeK = g.stats.life
    const R = tight ? B.tightR : B.looseR
    const vmax = B.speed * g.stats.speed * (tight ? B.tightSpeed : 1)
    let cx = 0, cy = 0, cz = 0, cn = 0, picked = 0

    for (let i = 0; i < CAP; i++) {
      const s = this.st[i]
      if (s === NONE) continue
      const a = i * 3
      const ph = this.ph[i] * 6.283

      if (s === DAZED) {
        V[a + 1] -= 8.5 * dt
        const gy = g.ground(P[a], P[a + 1], P[a + 2]) + 0.025
        P[a] += V[a] * dt; P[a + 1] += V[a + 1] * dt; P[a + 2] += V[a + 2] * dt
        if (P[a + 1] < gy) {
          P[a + 1] = gy
          V[a + 1] = V[a + 1] < -1.2 ? -V[a + 1] * 0.3 : 0
          V[a] *= 0.4; V[a + 2] *= 0.4
        }
        this.clampRoom(a)
        this.life[i] -= dt
        const dx = P[a] - this.center.x, dz = P[a + 2] - this.center.z, dy = this.center.y - P[a + 1]
        this.age[i] += dt
        const age = this.age[i]
        if (age > 0.9 && dy < 1.15 && dy > -0.4 && dx * dx + dz * dz < B.pickupR * B.pickupR) this.timer[i] += dt
        if (this.timer[i] > 0.22 + this.ph[i] * 0.3) {
          this.st[i] = FLY
          this.timer[i] = 0
          V[a + 1] = rnd(1.4, 2.4)
          picked++
        } else if (this.life[i] <= 0) {
          this.st[i] = NONE
          this.lost++
          g.onLost?.(P[a], P[a + 1], P[a + 2])
        }
        continue
      }

      let gx, gy, gz, sp = vmax, ag = this.agil[i]
      if (s === LETTER) {
        const w = Math.sin(T * (0.5 + this.ph[i]) + ph * 3) * 0.02
        gx = this.goal[a] + D[a] * w; gy = this.goal[a + 1] + D[a + 1] * w; gz = this.goal[a + 2] + D[a + 2] * w
        const k = Math.min(1, dt * (2 + this.ph[i] * 4))
        P[a] += (gx - P[a]) * k; P[a + 1] += (gy - P[a + 1]) * k; P[a + 2] += (gz - P[a + 2]) * k
        continue
      }
      if (s === LEAVE) {
        gx = this.goal[a]; gy = this.goal[a + 1]; gz = this.goal[a + 2]
        sp = 6; ag = 3
        if (Math.hypot(P[a] - gx, P[a + 1] - gy, P[a + 2] - gz) < 0.6) { this.st[i] = NONE; continue }
      } else if (this.job[i] === 1 && !tight) {
        // домой с грузом
        gx = O[a] * 0.95 + g.comb.x; gy = g.comb.y + O[a + 1] * 0.32; gz = g.comb.z + 0.16
        const d = Math.hypot(P[a] - gx, P[a + 1] - gy, P[a + 2] - gz)
        if (d < 0.22) {
          this.timer[i] += dt
          if (this.timer[i] > B.unloadTime) {
            g.onHoney(this.load[i])
            this.load[i] = 0; this.job[i] = 0; this.timer[i] = 0
          }
        }
      } else {
        const w1 = T * (0.7 + this.ph[i] * 0.9) + ph
        gx = g.target.x + (O[a] + 0.4 * Math.sin(w1 * 1.7)) * R
        gy = g.target.y + (O[a + 1] * 0.8 + 0.3 * Math.sin(w1 * 2.3 + 2)) * R
        gz = g.target.z + (O[a + 2] + 0.4 * Math.cos(w1 * 1.3)) * R
        cx += P[a]; cy += P[a + 1]; cz += P[a + 2]; cn++
        if (!tight && this.load[i] === 0) {
          let at = null
          for (const f of g.foods) {
            if (f.left <= 0) continue
            const dx = P[a] - f.pos.x, dy = P[a + 1] - f.pos.y, dz = P[a + 2] - f.pos.z
            if (dx * dx + dy * dy + dz * dz < f.r * f.r) { at = f; break }
          }
          if (at) {
            this.timer[i] += dt * g.stats.collect
            if (this.timer[i] > B.collectTime * (0.6 + this.ph[i] * 0.8)) {
              const q = Math.min(g.stats.carry, at.left)
              at.left -= q
              this.load[i] = q; this.job[i] = 1; this.timer[i] = 0
            }
          }
        } else if (!tight && this.load[i] > 0) this.job[i] = 1
      }
      let ax = (gx - P[a]) * 6, ay = (gy - P[a + 1]) * 6, az = (gz - P[a + 2]) * 6
      const m = Math.hypot(ax, ay, az)
      if (m > sp) { const k = sp / m; ax *= k; ay *= k; az *= k }
      const k = Math.min(1, dt * ag)
      V[a] += (ax - V[a]) * k; V[a + 1] += (ay - V[a + 1]) * k; V[a + 2] += (az - V[a + 2]) * k
      // дрожание полёта
      const j = tight ? 5 : 11
      V[a] += Math.sin(T * 9.1 + ph * 5) * j * dt; V[a + 1] += Math.sin(T * 11.3 + ph * 7) * j * dt; V[a + 2] += Math.cos(T * 8.3 + ph * 3) * j * dt
      P[a] += V[a] * dt; P[a + 1] += V[a + 1] * dt; P[a + 2] += V[a + 2] * dt
      if (s === FLY) this.clampRoom(a)
    }
    if (cn) {
      const k = 1 - Math.exp(-dt * 14)
      this.center.x += (cx / cn - this.center.x) * k
      this.center.y += (cy / cn - this.center.y) * k
      this.center.z += (cz / cn - this.center.z) * k
    }
    this.followers = cn
    if (picked) g.onPick?.(picked)
  }

  clampRoom(a) {
    const P = this.pos, V = this.vel
    if (P[a] < -5.1) { P[a] = -5.1; V[a] *= -0.3 } else if (P[a] > 5.1) { P[a] = 5.1; V[a] *= -0.3 }
    if (P[a + 2] < 0.1) { P[a + 2] = 0.1; V[a + 2] *= -0.3 } else if (P[a + 2] > 6.6) { P[a + 2] = 6.6; V[a + 2] *= -0.3 }
    if (P[a + 1] < 0.05) { P[a + 1] = 0.05; V[a + 1] *= -0.3 } else if (P[a + 1] > 4) P[a + 1] = 4
  }

  /** Складывает матрицы экземпляров. */
  draw(dt, beeScale = 1) {
    const M = this.body.instanceMatrix.array, S = this.shadow.instanceMatrix.array, I = this.info, Sh = this.aShade.array
    const { pos: P, vel: V, dir: D } = this
    let n = 0
    for (let i = 0; i < CAP; i++) {
      const s = this.st[i]
      if (s === NONE) continue
      const a = i * 3, m = n * 16
      let k = this.size[i] * beeScale
      let ux = 0, uy = 1, uz = 0
      if (s === LETTER) {
        k *= 1.1
      } else if (s === FLY || s === LEAVE) {
        const q = Math.min(1, dt * 9)
        D[a] += (V[a] - D[a]) * q; D[a + 1] += (V[a + 1] * 0.5 - D[a + 1]) * q; D[a + 2] += (V[a + 2] - D[a + 2]) * q
      } else {
        // лежит на спине и шевелит лапками
        uy = -1
        ux = Math.sin(this.time * 9 + this.ph[i] * 20) * 0.5
        if (this.life[i] < 4) k *= 0.8 + 0.28 * Math.sin(this.time * 14)
        k *= Math.min(1, this.life[i] / 0.5)
      }
      let fx = D[a], fy = s === DAZED ? 0 : D[a + 1], fz = D[a + 2]
      let l = Math.hypot(fx, fy, fz)
      if (l < 0.02) { fx = Math.sin(this.ph[i] * 6.28); fy = 0; fz = Math.cos(this.ph[i] * 6.28); l = 1 }
      fx /= l; fy /= l; fz /= l
      // x = up × fwd
      let rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx
      l = Math.hypot(rx, ry, rz) || 1
      rx /= l; ry /= l; rz /= l
      const vx = fy * rz - fz * ry, vy = fz * rx - fx * rz, vz = fx * ry - fy * rx
      M[m] = rx * k; M[m + 1] = ry * k; M[m + 2] = rz * k; M[m + 3] = 0
      M[m + 4] = vx * k; M[m + 5] = vy * k; M[m + 6] = vz * k; M[m + 7] = 0
      M[m + 8] = fx * k; M[m + 9] = fy * k; M[m + 10] = fz * k; M[m + 11] = 0
      M[m + 12] = P[a]; M[m + 13] = P[a + 1]; M[m + 14] = P[a + 2]; M[m + 15] = 1
      I[n * 3] = s === DAZED ? 0.12 : s === LETTER ? (this.ph[i] > 0.9 ? 1 : 0.05) : 1
      I[n * 3 + 1] = s === LETTER ? 0.4 : this.load[i] > 0 ? 1 : 0
      I[n * 3 + 2] = this.ph[i]
      const h = P[a + 1], w = 0.8 + h * 0.5
      S[m] = w; S[m + 5] = 1; S[m + 10] = w; S[m + 15] = 1
      S[m + 1] = S[m + 2] = S[m + 3] = S[m + 4] = S[m + 6] = S[m + 7] = S[m + 8] = S[m + 9] = S[m + 11] = 0
      S[m + 12] = P[a]; S[m + 13] = 0.008; S[m + 14] = P[a + 2]
      Sh[n] = s === LETTER ? 0.62 : 0.42 / (1 + h * 2.2)
      n++
    }
    this.body.count = this.wings.count = this.shadow.count = n
    this.body.instanceMatrix.needsUpdate = true
    this.shadow.instanceMatrix.needsUpdate = true
    this.aInfo.needsUpdate = true
    this.aShade.needsUpdate = true
  }
}
