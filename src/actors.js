// Куклы из Blender и их поведение. Позы считаются на ходу: каждая часть тела висит на своём шарнире.
import * as THREE from 'three'
import { B, GUESTS, GUEST_STAY, FOODS, DEVICES } from './config.js'
import { actorMaterial } from './world.js'

const V3 = THREE.Vector3
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))

// Места в зале: точка сиденья, куда смотрит, откуда подходит.
export const SEATS = [
  { p: [-0.62, 0.6], a: 0, from: [-0.62, 1.3] },
  { p: [0, 0.6], a: 0, from: [0, 1.3] },
  { p: [0.62, 0.6], a: 0, from: [0.62, 1.3] },
  { p: [-4.4, 1.93], a: Math.PI / 2, from: [-3.7, 1.93] },
  { p: [-4.4, 2.55], a: Math.PI / 2, from: [-3.7, 2.55] },
  { p: [-4.4, 3.17], a: Math.PI / 2, from: [-3.7, 3.17] },
  { p: [-2.05, 4.05], a: 0.75, from: [-1.65, 4.5] },
  { p: [0.95, 2.75], a: Math.PI / 2 + 0.12, from: [1.5, 3.3] },
]
const DOOR = [-4.12, -0.7]
const INSIDE = [-4.0, 1.05]

// Препятствия для курсора и для упавших пчёл: [x0,x1,y0,y1,z0,z1]
export const SOLIDS = [
  [1.9, 4.1, 0, 0.79, 1.92, 2.78], [3.5, 5.02, 0, 1.34, 0, 0.6], [3.55, 4.46, 1.34, 1.82, 0.14, 0.5],
  [3.1, 3.43, 0, 1.4, 0.07, 0.42], [-0.95, 0.95, 0, 0.45, 0.36, 0.9], [-0.95, 0.95, 0.45, 0.92, 0.28, 0.38],
  [-4.72, -4.1, 0, 0.45, 1.6, 3.5], [-4.78, -4.68, 0.45, 0.92, 1.6, 3.5], [-4.9, -4.35, 0, 0.5, 3.73, 4.27],
  [-2.3, -1.8, 0, 0.46, 3.8, 4.3], [0.7, 1.2, 0, 0.46, 2.5, 3], [-2.9, -2.2, 0, 1.2, 0.15, 0.85],
  [4.0, 4.85, 2.08, 2.75, 0.2, 1.0], [3.5, 4.3, 0, 1.6, 3.95, 4.65], [2.0, 2.7, 0, 0.52, 4.7, 5.3],
  [4.0, 5.0, 0, 0.25, 3.4, 3.9], [-1.25, 1.25, 1.75, 2.72, 0, 0.27], [-2.46, 2.46, 2.68, 3.55, 0, 0.18],
]

export class Puppets {
  constructor(src) {
    this.src = src
    this.mat = actorMaterial()
  }

  /** Копия модели по имени узла. */
  get(name, own = false) {
    const o = this.src.getObjectByName(name).clone(true)
    const mat = own ? actorMaterial() : this.mat
    o.traverse(m => { if (m.isMesh) m.material = mat })
    o.position.set(0, 0, 0)
    o.rotation.set(0, 0, 0)
    return o
  }

  person(tag) {
    const root = this.get(tag + '_root', true)
    const p = { root }
    root.traverse(o => {
      const k = o.name.split('_')[1]?.replace(/\d+$/, '')
      if (k && k !== 'root') p[k] = o
    })
    p.h = root.scale.x
    p.torsoY = p.torso.position.y
    return p
  }
}

/** Плавно ведёт куклу к позе. */
function pose(p, t, dt, k = 9) {
  const m = {
    torso: [t.lean || 0, t.twist || 0, t.sway || 0], head: t.head || [0, 0, 0],
    armL: t.armL || [0, 0, 0.12], armR: t.armR || [0, 0, -0.12], foreL: [t.foreL ?? -0.25, 0, 0], foreR: [t.foreR ?? -0.25, 0, 0],
    thighL: [t.thighL || 0, 0, t.open || 0], thighR: [t.thighR || 0, 0, -(t.open || 0)], shinL: [t.shinL || 0, 0, 0], shinR: [t.shinR || 0, 0, 0],
  }
  for (const n in m) {
    const o = p[n]
    if (!o) continue
    o.rotation.x = damp(o.rotation.x, m[n][0], k, dt)
    o.rotation.y = damp(o.rotation.y, m[n][1], k, dt)
    o.rotation.z = damp(o.rotation.z, m[n][2], k, dt)
  }
  p.root.position.y = damp(p.root.position.y, t.y || 0, k, dt)
}

const walkPose = (t, s = 1) => ({
  thighL: Math.sin(t) * 0.6 * s, thighR: -Math.sin(t) * 0.6 * s,
  shinL: Math.max(0, -Math.cos(t)) * 0.9 * s, shinR: Math.max(0, Math.cos(t)) * 0.9 * s,
  armL: [-Math.sin(t) * 0.5 * s, 0, 0.14], armR: [Math.sin(t) * 0.5 * s, 0, -0.14],
  sway: Math.sin(t) * 0.04, y: Math.abs(Math.sin(t)) * 0.03,
})

function blob(r) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), blob.mat ||= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(.04,.0,.0,.62*smoothstep(.5,.06,length(u))); }',
  }))
  m.position.y = 0.006
  m.renderOrder = 1
  return m
}

// ---------- посетитель ----------

export class Guest {
  constructor(g, type, food, seat, opts = {}) {
    this.g = g
    this.type = type
    this.cfg = { ...GUESTS[type], ...opts }
    this.seat = SEATS[seat]
    this.seatIndex = seat
    this.p = g.puppets.person(type)
    this.o = this.p.root
    this.o.rotation.order = 'YXZ'
    this.shadow = blob(0.42)
    g.scene.add(this.o, this.shadow)
    this.o.position.set(DOOR[0], 0, DOOR[1])
    this.path = [INSIDE, this.seat.from].map(q => new V3(q[0], 0, q[1]))
    this.state = 'in'
    this.t = 0
    this.noise = rnd(1.5, 2.6)
    this.pulse = 0
    this.need = this.cfg.need
    this.progress = 0
    this.pos = new V3()
    this.kind = 'guest'
    this.stay = opts.stay || GUEST_STAY
    // что держит в руках
    if (type === 'A' || type === 'B') {
      const m = g.puppets.get('mobile')
      m.position.set(0, -0.27, 0.05)
      m.rotation.x = type === 'A' ? 0.4 : -0.9
      this.p.foreR.add(m)
    }
    if (type === 'C') {
      this.spk = g.puppets.get('speaker')
      this.o.add(this.spk)
      this.spk.position.set(0.26, 0.62, 0.2)
    }
    if (food) {
      const f = FOODS[food]
      const m = g.puppets.get(f.node)
      m.scale.setScalar(food === 'tray' ? 1 : 1.25)
      this.o.add(m)
      this.food = { mesh: m, left: f.amount, max: f.amount, pos: new V3(), r: food === 'tray' ? 0.85 : 0.68, name: f.name }
      g.foods.push(this.food)
    }
  }

  get actionable() { return this.state === 'sit' && this.t > 0.6 }

  leave(panic) {
    if (this.state === 'out' || this.state === 'panic') return
    this.state = panic ? 'panic' : 'out'
    this.t = 0
    this.path = [this.seat.from, INSIDE, DOOR].map(q => new V3(q[0], 0, q[1]))
    if (this.food) this.g.foods.splice(this.g.foods.indexOf(this.food), 1)
  }

  sting() {
    const s = this.g.stats.sting
    this.g.swarm.take(this.pos, 1.2, s)
    this.g.stung++
    this.g.audio.play('sting')
    this.g.audio.play('scream', this.type === 'A' ? 1.35 : this.type === 'D' ? 0.8 : 1)
    this.g.toast(`УКУС: МИНУС ${s} ПЧЁЛ`)
    this.leave(true)
  }

  walk(dt, speed) {
    const q = this.path[0]
    const dx = q.x - this.o.position.x, dz = q.z - this.o.position.z
    const d = Math.hypot(dx, dz)
    const a = Math.atan2(dx, dz)
    let da = a - this.o.rotation.y
    da = Math.atan2(Math.sin(da), Math.cos(da))
    this.o.rotation.y += da * Math.min(1, dt * 9)
    const st = Math.min(d, speed * dt)
    this.o.position.x += dx / (d || 1) * st
    this.o.position.z += dz / (d || 1) * st
    if (d < 0.05) this.path.shift()
    return this.path.length === 0
  }

  update(dt) {
    this.t += dt
    const { p, o, type } = this
    const T = this.t
    this.pulse = Math.max(0, this.pulse - dt * 3)
    if (this.state === 'in') {
      const w = walkPose(T * 8.5)
      w.armL = [-0.75, 0, 0.1]; w.armR = [-0.75, 0, -0.1]; w.foreL = w.foreR = -0.9
      pose(p, w, dt, 14)
      if (this.food) this.food.mesh.position.set(0, 0.92, 0.33)
      if (this.walk(dt, 1.55)) { this.state = 'turn'; this.t = 0 }
    } else if (this.state === 'turn') {
      let da = this.seat.a - o.rotation.y
      da = Math.atan2(Math.sin(da), Math.cos(da))
      o.rotation.y += da * Math.min(1, dt * 8)
      const [sx, sz] = this.seat.p
      o.position.x = damp(o.position.x, sx, 6, dt)
      o.position.z = damp(o.position.z, sz, 6, dt)
      this.sitPose(dt, 7)
      if (T > 0.8) { this.state = 'sit'; this.t = 0; o.position.x = sx; o.position.z = sz; o.rotation.y = this.seat.a }
    } else if (this.state === 'sit') {
      this.sitPose(dt, 8)
      this.noise -= dt
      if (this.noise <= 0) {
        this.noise = this.cfg.every * rnd(0.9, 1.1)
        this.pulse = 1
        this.g.noise.emit(this.pos.x, this.pos.y + 0.1, this.pos.z, this.cfg.power, this.cfg.range, 0xfff2dc)
        this.g.audio.play(this.cfg.sound, 1, this.pos.x)
      }
      if (T > this.stay || (this.food && this.food.left <= 0 && T > 9 && !this.cfg.stubborn)) this.leave(false)
    } else {
      const fast = this.state === 'panic'
      if (this.food) this.food.mesh.visible = !fast
      const w = walkPose(T * (fast ? 17 : 8.5), fast ? 1.3 : 1)
      if (fast) {
        w.armL = [-2.7 + Math.sin(T * 23) * 0.35, 0, 0.5]; w.armR = [-2.7 + Math.cos(T * 21) * 0.35, 0, -0.5]
        w.foreL = w.foreR = -0.4; w.lean = 0.25
      }
      pose(p, w, dt, 14)
      if (this.walk(dt, fast ? 3.6 : 1.6)) this.dead = true
    }
    const c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y)
    const at = (l, y, out) => out.set(o.position.x + s * l, y, o.position.z + c * l)
    at(0.12, this.state === 'sit' ? 1.12 : 1.25, this.pos)
    if (this.food) {
      const m = this.food.mesh
      m.scale.setScalar((this.food.max > 900 ? 1 : 1.25) * (0.35 + 0.65 * Math.sqrt(Math.max(0, this.food.left / this.food.max))))
      at(m.position.z * p.h, m.position.y * p.h + o.position.y + 0.12, this.food.pos)
    }
    this.shadow.position.x = o.position.x
    this.shadow.position.z = o.position.z
  }

  sitPose(dt, k) {
    const T = this.t, u = this.pulse
    const t = { y: -0.27 * this.p.h, thighL: -1.28, thighR: -1.28, shinL: 1.2, shinR: 1.2, open: 0.1, lean: -0.06 }
    if (this.type === 'A') {
      Object.assign(t, { armR: [-0.85, 0, -0.25], foreR: -1.75, armL: [-0.5 - u * 0.5, 0, 0.35], foreL: -0.8 - u * 0.7, head: [0.05 - u * 0.12, Math.sin(T * 1.3) * 0.25, u * 0.1] })
    } else if (this.type === 'B') {
      Object.assign(t, { armR: [-0.7, 0, 0.12], foreR: -1.35, armL: [-0.7, 0, -0.12], foreL: -1.35, head: [0.38, 0, 0], lean: 0.12, sway: Math.sin(T * 2.2) * 0.05 })
    } else if (this.type === 'C') {
      Object.assign(t, { armR: [-0.35, 0, -0.3], foreR: -0.7, armL: [-0.45, 0, 0.5], foreL: -0.75, head: [u * 0.28, 0.1, 0], y: t.y + u * 0.015 })
    } else {
      Object.assign(t, { armR: [-0.4, 0, 0.15], foreR: -1.3, armL: [-0.4, 0, -0.15], foreL: -1.3, head: [-0.42 + u * 0.25, 0.12, 0.18], lean: -0.16 - u * 0.05 })
    }
    if (this.singing) {
      Object.assign(t, { armR: [-1.0, 0, 0.1], foreR: -1.8, armL: [-2.2 + Math.sin(T * 3) * 0.3, 0, 0.5], foreL: -0.4, head: [-0.25, Math.sin(T * 2) * 0.3, 0], sway: Math.sin(T * 3) * 0.12 })
    }
    pose(this.p, t, dt, k)
    if (this.food) this.food.mesh.position.set(0, 0.86, 0.3)
    if (this.spk) this.spk.scale.setScalar(1 + u * 0.12)
  }

  dispose() { this.g.scene.remove(this.o, this.shadow) }
}

// ---------- дежурный ----------

export class Officer {
  constructor(g) {
    this.g = g
    this.p = g.puppets.person('O')
    this.o = this.p.root
    this.o.position.set(2.95, 0, 1.42)
    this.cap = g.puppets.get('O_cap')
    this.cap.position.set(3.72, 0.785, 2.12)
    this.cap.rotation.y = 0.5
    this.can = g.puppets.get('spray')
    this.can.position.set(0, -0.3, 0.06)
    this.can.visible = false
    this.p.foreR.add(this.can)
    this.shadow = blob(0.5)
    this.shadow.position.set(2.95, 0.006, 1.5)
    g.scene.add(this.o, this.cap, this.shadow)
    this.level = 0
    this.state = 'sleep'
    this.t = 0
    this.zz = 0
    this.aim = new V3()
    this.head = new V3(2.95, 1.35, 1.6)
  }

  hear(power) {
    if (this.state === 'sleep') this.level = Math.min(100, this.level + power * B.sleepGain)
  }

  update(dt) {
    this.t += dt
    const T = this.t
    const seat = { y: -0.22, thighL: -1.3, thighR: -1.3, shinL: 1.25, shinR: 1.25 }
    if (this.state === 'sleep') {
      this.level = Math.max(0, this.level - B.sleepDecay * dt)
      const br = Math.sin(T * 1.7), n = this.level / 100
      pose(this.p, { ...seat, lean: 0.86 - n * 0.14 + br * 0.018, head: [0.42, 0.55, 0.2 - n * 0.2], armL: [-1.75, 0, -0.15], armR: [-1.75, 0, 0.15], foreL: -1.0, foreR: -1.0 }, dt, 5)
      if (n > 0.75) this.o.rotation.z = Math.sin(T * 24) * 0.012 * n
      if (this.level >= 99) { this.state = 'wake'; this.t = 0; this.g.onWake() }
    } else if (this.state === 'wake') {
      this.o.rotation.z = 0
      pose(this.p, { ...seat, lean: -0.05, head: [0, Math.sin(T * 6) * 0.5, 0], armL: [-0.6, 0, 0.4], armR: [-1.4, 0, -0.1], foreL: -0.8, foreR: -0.5 }, dt, 9)
      this.can.visible = true
      this.aim.copy(this.g.swarm.center)
      if (T > 1.3) { this.state = 'spray'; this.t = 0; this.g.audio.play('spray') }
    } else {
      const c = this.g.swarm.center
      this.aim.lerp(c, 1 - Math.exp(-dt * 0.9))
      const a = Math.atan2(this.aim.x - this.o.position.x, this.aim.z - this.o.position.z)
      pose(this.p, { ...seat, twist: a * 0.55, lean: -0.02, head: [0, a * 0.4, 0], armR: [-1.55, a * 0.4, 0], foreR: -0.1, armL: [-0.6, 0, 0.3], foreL: -0.9 }, dt, 9)
      if (T < B.sprayTime) {
        this.zz -= dt
        if (this.zz <= 0) {
          this.zz = 0.075
          const from = new V3(this.o.position.x + Math.sin(a) * 0.5, 1.32, this.o.position.z + Math.cos(a) * 0.5)
          this.g.cloud.puff(from, this.aim.clone().sub(from).normalize())
        }
      } else if (T > B.sprayTime + 1.2) {
        this.state = 'sleep'; this.t = 0; this.level = 25; this.can.visible = false
        this.g.toast('ДЕЖУРНЫЙ СНОВА СПИТ')
      }
    }
  }
}

/** Аэрозоль: клубы, внутри которых пчёлы падают. */
export class Cloud {
  constructor(scene) {
    this.N = 90
    this.list = []
    const g = new THREE.PlaneGeometry(1, 1)
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1)
    g.setAttribute('aA', this.a)
    this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute float aA; varying float vA; varying vec2 u;
        void main(){ vA=aA; u=uv-.5; vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz);
        gl_Position=projectionMatrix*(c+vec4(position.xy*s,0.,0.)); }`,
      fragmentShader: 'varying float vA; varying vec2 u; void main(){ float d=length(u); gl_FragColor=vec4(.86,.95,.80,vA*smoothstep(.5,.0,d)); }',
    }), this.N)
    this.m.frustumCulled = false
    this.m.renderOrder = 5
    this.m.count = 0
    scene.add(this.m)
  }

  puff(from, dir) {
    if (this.list.length >= this.N) this.list.shift()
    this.list.push({ p: from.clone(), v: dir.multiplyScalar(rnd(3, 4.2)).add(new V3(rnd(-0.3, 0.3), rnd(-0.1, 0.3), rnd(-0.3, 0.3))), t: 0, life: rnd(2.6, 3.8) })
  }

  update(dt, g) {
    const M = new THREE.Matrix4()
    this.list = this.list.filter(q => (q.t += dt) < q.life)
    const sw = g.swarm
    this.list.forEach((q, i) => {
      q.v.multiplyScalar(Math.exp(-dt * 1.15))
      q.p.addScaledVector(q.v, dt)
      const r = 0.3 + q.t * 0.42
      M.makeScale(r, r, r).setPosition(q.p)
      this.m.setMatrixAt(i, M)
      this.a.array[i] = 0.34 * Math.min(1, q.t * 6) * (1 - q.t / q.life)
      const rr = (r * 0.42) ** 2
      const pr = 0.75 * dt * (1 - q.t / q.life)
      for (let k = 0; k < sw.n; k++) {
        if (sw.st[k] !== 1) continue
        const x = sw.pos[k * 3] - q.p.x, y = sw.pos[k * 3 + 1] - q.p.y, z = sw.pos[k * 3 + 2] - q.p.z
        if (x * x + y * y + z * z < rr && Math.random() < pr) sw.daze(k, x, y, z, 1)
      }
    })
    this.m.count = this.list.length
    this.m.instanceMatrix.needsUpdate = true
    this.a.needsUpdate = true
  }
}

// ---------- геккон ----------

export class Gecko {
  constructor(g) {
    this.g = g
    this.kind = 'gecko'
    this.o = g.puppets.get('G_body', true)
    this.o.matrixAutoUpdate = false
    this.parts = { tail: this.o.getObjectByName('G_tail'), legs: [0, 1, 2, 3].map(i => this.o.getObjectByName('G_leg' + i)) }
    g.scene.add(this.o)
    this.side = Math.random() < 0.5 ? -1 : 1
    this.home = new THREE.Vector2(this.side * 3.7, 3.55)
    this.q = this.home.clone()
    this.dir = new THREE.Vector2(-this.side, -0.5).normalize()
    this.pos = new V3(this.q.x, this.q.y, 0.15)
    this.need = 40
    this.progress = 0
    this.t = 0
    this.eat = 1
    this.call = 4
    this.state = 'hunt'
    this.fat = 1
  }

  get actionable() { return this.state === 'hunt' && this.t > 1.5 }

  scare() {
    this.state = 'flee'
    this.g.audio.play('gecko', 1.4)
    this.g.toast('ГЕККОН СБЕЖАЛ')
  }

  update(dt) {
    this.t += dt
    const g = this.g
    const goal = this.state === 'flee' ? this.home : new THREE.Vector2(this.side * 1.15, 2.15)
    const d = goal.clone().sub(this.q)
    const L = d.length()
    const sp = this.state === 'flee' ? 3.2 : 0.42
    const move = L > 0.06
    if (move) {
      d.divideScalar(L)
      this.dir.lerp(d, 1 - Math.exp(-dt * 6)).normalize()
      this.q.addScaledVector(d, Math.min(L, sp * dt))
    } else if (this.state === 'flee') { this.dead = true }
    this.pos.set(this.q.x, this.q.y, 0.16)
    if (this.state === 'hunt') {
      this.eat -= dt
      if (this.eat <= 0) {
        const n = g.swarm.take(this.pos, 0.62, 1)
        this.eat = n ? 0.55 : 0.2
        if (n) { this.fat = Math.min(1.35, this.fat + 0.02); this.snap = 1; g.audio.play('snap', 1, this.q.x) }
        else if (!move && this.t % 1 < 0.2) g.stealHoney(4)
      }
      this.call -= dt
      if (this.call <= 0) {
        this.call = 6.5
        g.audio.play('gecko', 1, this.q.x)
        g.noise.emit(this.pos.x, this.pos.y, this.pos.z, 0.2, 1.9, 0xbfe0ff)
      }
      if (this.t > 55) this.state = 'flee'
    }
    this.snap = Math.max(0, (this.snap || 0) - dt * 5)
    const w = this.t * (this.state === 'flee' ? 30 : 11)
    this.parts.tail.rotation.y = Math.sin(this.t * 2.4) * 0.35
    this.parts.legs.forEach((l, i) => { l.rotation.y = move ? Math.sin(w + (i === 1 || i === 2 ? Math.PI : 0)) * 0.42 : 0 })
    const Y = new V3(0, 0, 1), Z = new V3(this.dir.x, this.dir.y, 0), X = new V3().crossVectors(Y, Z)
    const s = 1.15
    this.o.matrix.makeBasis(X.multiplyScalar(s * this.fat), Y.multiplyScalar(s * this.fat), Z.multiplyScalar(s * (1 + this.snap * 0.15)))
      .setPosition(this.q.x, this.q.y, 0.02)
    this.o.matrixWorldNeedsUpdate = true
  }

  dispose() { this.g.scene.remove(this.o) }
}

// ---------- техника ----------

export class Device {
  constructor(g, id, pos) {
    this.g = g
    this.id = id
    this.kind = 'device'
    this.cfg = DEVICES[id]
    this.pos = pos
    this.need = this.cfg.need
    this.progress = 0
    this.on = false
    this.pulse = 0
    this.t = 0
    this.noise = 0
  }

  get actionable() { return this.on }

  start() {
    this.on = true
    this.t = 0
    this.noise = 1.1
    this.progress = 0
    this.g.toast(this.cfg.title)
  }

  stop(byBees) {
    if (!this.on) return
    this.on = false
    if (byBees) {
      this.g.audio.play('off', 1, this.pos.x)
      this.g.silenced++
      if (this.id === 'rooster') this.back = 26
    }
  }

  update(dt) {
    this.t += dt
    this.pulse = Math.max(0, this.pulse - dt * 2.4)
    if (this.back > 0 && (this.back -= dt) <= 0 && this.g.state === 'play') this.start()
    if (!this.on) return
    this.noise -= dt
    if (this.noise <= 0) {
      this.noise = this.cfg.every
      this.pulse = 1
      const c = { phone: 0xffb0a0, radio: 0xffc27a, tv: 0xa8d4ff, karaoke: 0xff8fd0, rooster: 0xffe08a }[this.id]
      this.g.noise.emit(this.pos.x, this.pos.y, this.pos.z, this.cfg.power, this.cfg.range, c)
      this.g.audio.play(this.cfg.sound, 1, this.pos.x)
    }
    if (this.t > this.cfg.life) this.stop(false)
  }
}

/** Всё неживое, что шевелится: телефон, рация, телевизор, вентилятор, караоке, петух, мотоцикл, цветы. */
export class Things {
  constructor(g) {
    this.g = g
    const P = g.puppets, S = g.scene
    const add = (n, x, y, z, ry = 0, s = 1) => {
      const o = P.get(n)
      o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s)
      S.add(o)
      return o
    }
    this.phone = add('phone_base', 2.3, 0.783, 2.3, 0.35, 1.25)
    this.handset = add('phone_handset', 2.3, 0.86, 2.27, 0.35, 1.25)
    this.radio = add('radio', 2.62, 0.783, 2.12, 0.1, 1.1)
    this.fan = add('fan_base', -2.82, 2.62, 0.02)
    this.fanHead = new THREE.Group()
    this.fanHead.position.set(-2.82, 2.62, 0.2)
    const cage = P.get('fan_cage'), bl = P.get('fan_blades')
    cage.position.z = -0.18; bl.position.z = -0.18
    this.blades = bl
    this.fanHead.add(cage, bl)
    S.add(this.fanHead)
    this.karaoke = new THREE.Group()
    this.karaoke.add(P.get('karaoke'))
    this.karaoke.position.set(3.9, 0, 4.3)
    this.karaoke.rotation.y = -0.55
    S.add(this.karaoke)
    const ks = blob(0.62); ks.position.set(3.9, 0.006, 4.3); S.add(ks)
    const mic = P.get('mic'); mic.position.set(-0.2, 1.615, 0.02); mic.rotation.set(0, 0.7, Math.PI / 2); this.karaoke.add(mic)
    this.rooster = add('R_body', 2.35, 0.03, 5.0, -0.5, 0.95)
    this.rHead = this.rooster.getObjectByName('R_head')
    this.bike = add('motorbike', -9, 0, -1.5, Math.PI / 2)
    this.bike.visible = false
    this.bikeLight = new THREE.PointLight(0xfff0c8, 0, 7, 1.6)
    S.add(this.bikeLight)

    // экраны
    this.tv = this.screen(64, 46, 0.66, 0.47)
    this.tv.mesh.position.set(0, 0.025, 0.154)
    const tvG = new THREE.Group()
    tvG.position.set(4.42, 2.42, 0.62); tvG.rotation.y = -0.42
    tvG.add(this.tv.mesh); S.add(tvG)
    this.ks = this.screen(64, 42, 0.62, 0.40)
    this.ks.mesh.position.set(0, 1.33, 0.192)
    this.karaoke.add(this.ks.mesh)

    // цветы гибискуса
    this.flowers = [[-2.72, 1.18, 0.66], [-2.38, 1.24, 0.60], [-2.92, 0.94, 0.72], [-2.30, 0.90, 0.80], [-2.58, 0.98, 0.86]].map(([x, y, z], i) => {
      const f = P.get('flower')
      f.position.set(x, y, z)
      f.rotation.set(0.9, i * 1.3, 0.2 * (i - 2), 'YXZ')
      f.scale.setScalar(1.35)
      S.add(f)
      return f
    })
    this.plantFood = { left: 240, max: 240, pos: new V3(-2.58, 1.12, 0.78), r: 0.62, name: 'ГИБИСКУС', plant: true }
    const milk = add('food_milk', 3.42, 0.783, 2.55, 0.4, 1.35)
    this.milk = milk
    this.milkFood = { left: 280, max: 280, pos: new V3(3.42, 0.98, 2.55), r: 0.5, name: 'СГУЩЁНКА' }

    this.dev = {
      phone: new Device(g, 'phone', new V3(2.3, 0.98, 2.3)),
      radio: new Device(g, 'radio', new V3(2.62, 0.95, 2.15)),
      tv: new Device(g, 'tv', new V3(4.3, 2.4, 0.85)),
      karaoke: new Device(g, 'karaoke', new V3(3.75, 1.15, 4.6)),
      rooster: new Device(g, 'rooster', new V3(2.35, 0.62, 5.0)),
    }
    this.t = 0
  }

  screen(w, h, W, H) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.magFilter = THREE.NearestFilter
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex }))
    return { c: c.getContext('2d'), tex, mesh, w, h, next: 0 }
  }

  drawTv(on) {
    const { c, w, h, tex } = this.tv, t = this.t
    if (!on) { c.fillStyle = '#0b0d10'; c.fillRect(0, 0, w, h); tex.needsUpdate = true; return }
    c.fillStyle = '#c9853f'; c.fillRect(0, 0, w, h)
    c.fillStyle = '#7a2b1d'; c.fillRect(0, 0, w, 11)
    for (let i = 0; i < 40; i++) { c.fillStyle = ['#d8b38c', '#e7d9bf', '#40557f'][i % 3]; c.fillRect((i * 13) % w, 1 + (i * 7) % 9 + (Math.random() < 0.3 ? 1 : 0), 2, 2) }
    c.strokeStyle = '#f7ead0'; c.strokeRect(0.5, 14.5, w - 1, h - 18); c.beginPath(); c.arc(w / 2, h / 2 + 5, 7, 0, 7); c.stroke()
    for (let i = 0; i < 8; i++) {
      const x = w / 2 + Math.sin(t * (0.9 + i * 0.13) + i * 2) * 26, y = 28 + Math.cos(t * (0.7 + i * 0.1) + i) * 10
      c.fillStyle = i % 2 ? '#f2f2f2' : '#1d3f9a'; c.fillRect(x - 1, y - 3, 3, 5)
      c.fillStyle = '#5a3520'; c.fillRect(x - 1, y - 5, 3, 2)
    }
    c.fillStyle = '#ff6a13'; c.fillRect(w / 2 + Math.sin(t * 2.1) * 24, 22 + Math.abs(Math.sin(t * 6)) * 9, 2, 2)
    c.fillStyle = '#111'; c.fillRect(2, h - 8, 28, 6)
    c.fillStyle = '#ffd34d'; for (let i = 0; i < 5; i++) c.fillRect(4 + i * 5, h - 6, 3, 2)
    tex.needsUpdate = true
  }

  drawKaraoke(on, pulse) {
    const { c, w, h, tex } = this.ks, t = this.t
    if (!on) { c.fillStyle = '#0c0a0e'; c.fillRect(0, 0, w, h); tex.needsUpdate = true; return }
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#2b1a6b'); g.addColorStop(0.55, '#e0567c'); g.addColorStop(1, '#1b2c55')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(w / 2, h * 0.52, 8 + pulse * 3, Math.PI, 0); c.fill()
    for (let r = 0; r < 2; r++) {
      const p = (t * 0.45 + r * 0.5) % 1
      for (let i = 0; i < 9; i++) { c.fillStyle = i / 9 < p ? '#ffe14d' : '#fff'; c.fillRect(6 + i * 6, h - 14 + r * 7, 4, 4) }
    }
    tex.needsUpdate = true
  }

  /** Мотоцикл с прямотоком проносится мимо двери. */
  ride() { this.ride_ = 0; this.bike.visible = true }

  update(dt) {
    this.t += dt
    const T = this.t, d = this.dev, g = this.g
    for (const k in d) d[k].update(dt)
    const ring = d.phone.on ? d.phone.pulse : 0
    this.handset.position.y = 0.86 + ring * 0.05 * Math.abs(Math.sin(T * 45))
    this.handset.rotation.z = ring * Math.sin(T * 60) * 0.16
    this.phone.rotation.z = ring * Math.sin(T * 55) * 0.03
    this.radio.scale.setScalar(1.1 * (1 + d.radio.pulse * 0.05 * Math.sin(T * 50)))
    this.fanHead.rotation.y = Math.sin(T * 0.6) * 0.55
    this.blades.rotation.z = T * 19
    const kp = d.karaoke.on ? d.karaoke.pulse : 0
    this.karaoke.scale.set(1 + kp * 0.03, 1 - kp * 0.035, 1 + kp * 0.03)
    this.karaoke.rotation.z = d.karaoke.on ? Math.sin(T * 6) * 0.012 : 0
    // петух набирает воздух перед криком: по шее видно, что сейчас будет
    const r = d.rooster
    const wind = r.on && r.noise < 1.1 ? 1 - r.noise / 1.1 : 0
    const cry = r.on ? r.pulse : 0
    this.rHead.rotation.x = damp(this.rHead.rotation.x, -wind * 0.35 - cry * 0.8 + (wind + cry ? 0 : Math.sin(T * 1.7) * 0.15), 12, dt)
    this.rHead.scale.y = damp(this.rHead.scale.y, 1 + wind * 0.35 + cry * 0.5, 12, dt)
    this.rHead.rotation.y = wind + cry ? 0 : Math.sin(T * 0.9) * 0.6
    if (this.t > this.tv.next) {
      this.tv.next = this.t + 0.1
      this.drawTv(d.tv.on)
      this.drawKaraoke(d.karaoke.on, kp)
    }
    // цветы раскрываются, пока в них есть нектар
    const pf = this.plantFood
    pf.left = Math.min(pf.max, pf.left + dt * 2.4)
    this.milkFood.left = Math.min(this.milkFood.max, this.milkFood.left + dt * 1.4)
    this.flowers.forEach((f, i) => f.scale.setScalar(1.35 * (0.5 + 0.5 * THREE.MathUtils.clamp(pf.left / pf.max * 5 - i, 0, 1))))
    if (this.ride_ !== undefined) {
      this.ride_ += dt
      const x = -9 + this.ride_ * 5.2
      this.bike.position.set(x, 0, -1.45)
      this.bikeLight.position.set(x + 1.3, 1, -1.1)
      this.bikeLight.intensity = 14 * Math.exp(-((x + 4.4) ** 2) * 0.22)
      if (!this.rode && x > -4.4) {
        this.rode = true
        g.noise.emit(-4.1, 1.0, -0.2, 0.62, 9.5, 0xffffff, 6)
        g.shake = 1
      }
      if (this.ride_ > 2.4) { this.ride_ = undefined; this.rode = false; this.bike.visible = false; this.bikeLight.intensity = 0 }
    }
  }
}
