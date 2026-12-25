// Правила ночи. Рендер сюда не заглядывает: update(dt) можно крутить быстрее реального времени.
import * as THREE from 'three'
import { B, NIGHT, PERKS, FOODS } from './config.js'
import { NW, shared } from './world.js'
import { Guest, Officer, Cloud, Gecko, Things, SOLIDS } from './actors.js'

const V3 = THREE.Vector3

/** Волны шума: сфера растёт от источника, фронт сбивает пчёл. */
class Noise {
  constructor(g) { this.g = g; this.list = [] }
  emit(x, y, z, power, range, color, speed = B.waveSpeed) {
    if (this.list.length >= NW) this.list.shift()
    this.list.push({ x, y, z, power, range, color: new THREE.Color(color), r: 0.05, speed })
    this.g.officer.hear(power * range * 0.36)
  }

  update(dt) {
    const g = this.g
    let fell = 0
    for (const w of this.list) {
      const r0 = w.r
      w.r += w.speed * dt
      if (g.state === 'play') fell += g.swarm.hitByWave(w, r0, w.r, g.tight, g.stats, g.shelter)
    }
    if (fell > 3) g.audio.play('fall', fell)
    g.fell += fell
    this.list = this.list.filter(w => w.r < w.range)
    for (let i = 0; i < NW; i++) {
      const w = this.list[i]
      const a = shared.uWave.value[i], b = shared.uWaveB.value[i]
      if (!w) { b.x = 0; continue }
      a.set(w.x, w.y, w.z, w.r)
      b.set(w.power, w.range, 0, 0)
      shared.uWaveC.value[i].copy(w.color)
    }
  }
}

export class Game {
  constructor({ scene, swarm, puppets, audio, board, layout }) {
    Object.assign(this, { scene, swarm, puppets, audio, board, layout })
    this.state = 'menu'
    this.target = new V3(0, 1.6, 2.6)
    this.tight = false
    this.shake = 0
    this.foods = []
    this.guests = []
    this.shelter = { x: 0, y: 2.35, z: 0.2, r: B.shelterR }
    this.comb = { x: 0, y: 2.36, z: 0.28 }
    this.stats = this.freshStats()
    this.noise = new Noise(this)
    this.officer = new Officer(this)
    this.cloud = new Cloud(scene)
    this.things = new Things(this)
    this.gecko = null
    this.cellsAt = layout.cells
    this.makeHoney()
    this.reset()
  }

  freshStats() { return { speed: 1, carry: 1, collect: 1, daze: 1, shelter: B.shelterR, life: 1, sting: B.stingCost, brood: B.beesPerCell } }

  reset() {
    for (const q of this.guests) q.dispose()
    this.gecko?.dispose()
    this.gecko = null
    this.guests = []
    this.foods.length = 0
    this.foods.push(this.things.plantFood, this.things.milkFood)
    this.things.plantFood.left = 240
    this.things.milkFood.left = 280
    for (const k in this.things.dev) { const d = this.things.dev[k]; d.on = false; d.back = 0; d.progress = 0 }
    this.stats = this.freshStats()
    this.hour = B.startHour
    this.next = 0
    this.honey = 0
    this.cells = 0
    this.stung = 0; this.fell = 0; this.silenced = 0
    this.perks = []
    this.officer.level = 0
    this.officer.state = 'sleep'
    this.officer.can.visible = false
    this.cloud.list = []
    this.noise.list = []
    this.lesson = 0
    this.lastHour = B.startHour
    this.board.clear()
    this.drawHoney()
  }

  start() {
    this.reset()
    this.state = 'play'
    this.toast('ТИШЕ! ДЕЖУРНЫЙ СПИТ')
  }

  toast(s, urgent) { this.board.say(s, urgent) }

  // ---------- мёд ----------

  makeHoney() {
    const R = 0.134 / Math.sqrt(3)
    const g = new THREE.CylinderGeometry(R * 0.9, R * 0.9, 0.05, 6).rotateX(Math.PI / 2)
    // мёд: темнее к стенкам, светлее в толще, блик от ламп сверху
    this.honeyMat = new THREE.ShaderMaterial({
      uniforms: { uL: { value: 1 } },
      vertexShader: `varying vec2 q; varying float vF;
        void main(){ q = position.xy / ${(R * 0.9).toFixed(5)}; vF = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 q; varying float vF; uniform float uL;
        void main(){
          float r = length(q);
          vec3 c = mix(vec3(1., .66, .10), vec3(.80, .36, .02), smoothstep(.15, 1., r));
          c = mix(vec3(.55, .24, .03), c, vF);
          c += vec3(1., .85, .5) * smoothstep(.34, .0, length((q - vec2(-.22, .42)) * vec2(1., 1.7))) * .55 * vF;
          gl_FragColor = vec4(c * uL, 1.);
        }`,
    })
    this.honeyMesh = new THREE.InstancedMesh(g, this.honeyMat, this.cellsAt.length)
    this.honeyMesh.frustumCulled = false
    this.scene.add(this.honeyMesh)
  }

  drawHoney() {
    const M = new THREE.Matrix4(), C = new THREE.Color()
    this.cellsAt.forEach(([x, y], i) => {
      const f = THREE.MathUtils.clamp(this.honey / B.nectarPerCell - i, 0, 1)
      const s = f <= 0 ? 0.0001 : 0.35 + 0.65 * f
      M.makeScale(s, s, 1).setPosition(x, y, 0.19 + f * 0.05)
      this.honeyMesh.setMatrixAt(i, M)
      this.honeyMesh.setColorAt(i, C.setRGB(f >= 1 ? 1 : 0.35, 1, 1))
    })
    this.honeyMesh.instanceMatrix.needsUpdate = true
    this.honeyMesh.instanceColor.needsUpdate = true
  }

  addHoney(q) {
    this.honey = Math.min(B.nectarPerCell * this.cellsAt.length, this.honey + q)
    const c = Math.floor(this.honey / B.nectarPerCell + 1e-6)
    if (c > this.cells) {
      this.swarm.hatch((c - this.cells) * this.stats.brood)
      this.cells = c
      this.audio.play('cell', c)
    }
    this.dirtyHoney = true
  }

  stealHoney(q) {
    if (this.honey <= 0) return
    this.honey = Math.max(0, this.honey - q)
    this.cells = Math.min(this.cells, Math.floor(this.honey / B.nectarPerCell))
    this.dirtyHoney = true
  }

  // ---------- события ----------

  fire([, kind, arg]) {
    if (kind === 'device') {
      this.things.dev[arg].start()
    } else if (kind === 'guest') {
      let [type, food, seat] = arg
      const busy = new Set(this.guests.map(q => q.seatIndex))
      for (let i = 0; busy.has(seat) && i < 8; i++) seat = (seat + 3) % 8
      if (busy.has(seat)) return
      const q = new Guest(this, type, food, seat)
      this.guests.push(q)
      this.toast(`${q.cfg.name} + ${FOODS[food].name}`)
    } else if (kind === 'bike') {
      this.toast('МОТОЦИКЛ БЕЗ ГЛУШИТЕЛЯ!', true)
      this.audio.play('bike')
      this.things.ride()
    } else if (kind === 'gecko') {
      if (this.gecko) return
      this.gecko = new Gecko(this)
      this.toast('ГЕККОН ОХОТИТСЯ У СОТ', true)
      this.audio.play('gecko')
    } else if (kind === 'family') {
      this.toast('СЕМЬЯ ПРИШЛА ЗА СВОИМ КАРАОКЕ', true)
      const spots = [1, 0, 2]
      ;['A', 'C', 'D'].forEach((t, i) => {
        const old = this.guests.find(q => q.seatIndex === spots[i])
        if (old) old.leave(false)
        const q = new Guest(this, t, i === 0 ? 'tray' : null, spots[i], { stay: 62, need: 70, name: 'СЕМЬЯ', every: 4.4, power: 0.16, range: 2.2, stubborn: true })
        q.singing = true
        q.o.position.x -= i * 0.15
        q.o.position.z -= i * 0.8
        this.guests.push(q)
      })
    } else if (kind === 'vote') this.startVote()
  }

  startVote() {
    const left = PERKS.filter(p => !this.perks.includes(p.id))
    const a = left.splice(Math.random() * left.length | 0, 1)[0]
    const b = left.splice(Math.random() * left.length | 0, 1)[0]
    this.vote = { a, b, t: 8, na: 0, nb: 0, pa: new V3(-2.3, 1.5, 3.2), pb: new V3(2.3, 1.5, 3.2) }
    this.state = 'vote'
    this.audio.play('vote')
    this.toast('РОЙ РЕШАЕТ БОЛЬШИНСТВОМ')
  }

  updateVote(dt) {
    const v = this.vote
    v.t -= dt
    v.na = v.nb = 0
    const s = this.swarm
    for (let i = 0; i < s.n; i++) if (s.st[i] === 1) s.pos[i * 3] < 0 ? v.na++ : v.nb++
    if (v.t <= 0) {
      const p = v.na >= v.nb ? v.a : v.b
      this.perks.push(p.id)
      p.apply(this.stats, this)
      this.shelter.r = this.stats.shelter
      this.vote = null
      this.state = 'play'
      this.toast('РЕШЕНО: ' + p.title)
      this.audio.play('hour')
    }
  }

  onWake() {
    this.toast('ДЕЖУРНЫЙ ПРОСНУЛСЯ! УВОДИ РОЙ', true)
    this.audio.play('wake')
  }

  /** Всё, что можно выключить или прогнать комом. */
  actions() {
    const a = []
    for (const k in this.things.dev) if (this.things.dev[k].on) a.push(this.things.dev[k])
    for (const q of this.guests) if (q.actionable) a.push(q)
    if (this.gecko?.actionable) a.push(this.gecko)
    return a
  }

  updateActions(dt) {
    for (const a of this.actions()) {
      a.have = this.swarm.near(a.pos, 0.85)
      const time = a.kind === 'guest' ? B.stingTime : B.switchTime
      if (this.tight && a.have >= a.need) a.progress += dt / time * Math.min(1.5, a.have / a.need)
      else a.progress = Math.max(0, a.progress - dt * 1.5)
      if (a.progress >= 1) {
        a.progress = 0
        if (a.kind === 'guest') a.sting()
        else if (a.kind === 'gecko') a.scare()
        else a.stop(true)
      }
    }
  }

  ground(x, y, z) {
    let h = 0
    for (const b of SOLIDS) if (x > b[0] && x < b[1] && z > b[4] && z < b[5] && b[3] > h && y > b[3] - 0.12) h = b[3]
    return h
  }

  clock() {
    const m = Math.floor(this.hour * 60 / 5) * 5
    return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  }

  update(dt) {
    const playing = this.state === 'play'
    this.shake = Math.max(0, this.shake - dt * 1.6)
    if (playing) {
      this.hour += dt / B.hourSec
      while (this.next < NIGHT.length && NIGHT[this.next][0] <= this.hour && this.state === 'play') this.fire(NIGHT[this.next++])
      if (Math.floor(this.hour) > this.lastHour) { this.lastHour = Math.floor(this.hour); this.audio.play('hour') }
      this.updateActions(dt)
    } else if (this.state === 'vote') this.updateVote(dt)

    const live = playing || this.state === 'over' || this.state === 'menu'
    if (live) {
      this.things.update(dt)
      for (const q of this.guests) q.update(dt)
      if (this.guests.some(q => q.dead)) {
        for (const q of this.guests) if (q.dead) q.dispose()
        this.guests = this.guests.filter(q => !q.dead)
      }
      if (this.gecko) { this.gecko.update(dt); if (this.gecko.dead) { this.gecko.dispose(); this.gecko = null } }
      this.officer.update(dt)
      this.noise.update(dt)
    }
    this.cloud.update(dt, this)
    this.swarm.update(dt, {
      target: this.target, tight: this.tight, stats: this.stats, foods: this.state === 'play' ? this.foods : [], comb: this.comb,
      ground: this.ground, onHoney: q => this.addHoney(q), onPick: () => this.audio.play('pick'),
    })
    if (this.dirtyHoney) { this.drawHoney(); this.dirtyHoney = false }
    if (playing) {
      this.bees = this.swarm.alive()
      if (this.bees < B.startBees && (this.grow = (this.grow || 0) + dt) > B.regrow) { this.grow = 0; this.swarm.hatch(1) }
      this.lessons()
      if (this.cells >= this.cellsAt.length) this.finish('full')
      else if (this.bees < B.minBees) this.finish('lost')
      else if (this.hour >= B.endHour) this.finish('dawn')
    }
  }

  // подсказки ведут за руку только в первый час
  lessons() {
    const L = this.lesson
    if (L === 0 && this.honey > 0) this.lesson = 1
    if (L === 1 && this.things.dev.phone.on) this.lesson = 2
    if (L === 2 && !this.things.dev.phone.on) { this.lesson = 3; this.lessonT = this.hour }
    if (L === 3 && this.hour > this.lessonT + 0.35 && this.guests.some(q => q.state === 'sit')) { this.lesson = 4; this.lessonT = this.hour }
    if (L === 4 && this.hour > this.lessonT + 0.4) this.lesson = 5
  }

  finish(how) {
    this.state = 'over'
    this.how = how
    this.tight = false
    for (const k in this.things.dev) { this.things.dev[k].on = false; this.things.dev[k].back = 0 }
    for (const q of this.guests) q.leave(false)
    this.gecko?.scare()
    const won = how === 'full'
    this.result = {
      how, won, cells: this.cells, total: this.cellsAt.length, bees: this.bees, lost: this.swarm.lost, stung: this.stung,
      silenced: this.silenced, time: this.clock(), score: this.cells * 10 + this.bees + (won ? Math.round((B.endHour - this.hour) * 60) : 0),
    }
    this.board.clear()
    this.toast(won ? 'СОТЫ ПОЛНЫ. ТИШИНА' : how === 'dawn' ? 'РАССВЕТ' : 'РОЙ РАСПАЛСЯ')
    this.target.set(0, 1.95, 0.75)
    this.audio.play(won ? 'win' : 'lose')
    this.onOver?.(this.result)
  }
}

