// Курсор, палец или клавиши -> точка в зале, куда летит рой.
import * as THREE from 'three'
import { SOLIDS } from './actors.js'

const V3 = THREE.Vector3

export class Input {
  constructor(canvas, camera) {
    this.camera = camera
    this.ndc = new THREE.Vector2(0, -0.1)
    this.held = new Set()
    this.keys = new Set()
    this.touch = matchMedia('(pointer: coarse)').matches
    this.ray = new THREE.Raycaster()
    this.hit = new V3(0, 0, 3)
    this.normal = new V3(0, 1, 0)
    this.target = new V3(0, 1.4, 3)
    const move = e => {
      const lift = e.pointerType === 'touch' ? 64 : 0   // чтобы палец не закрывал рой
      this.ndc.set(e.clientX / innerWidth * 2 - 1, 1 - (e.clientY - lift) / innerHeight * 2)
    }
    addEventListener('pointermove', e => { if (e.target.id !== 'squeeze') move(e) })
    canvas.addEventListener('pointerdown', e => {
      move(e)
      if (e.pointerType === 'touch') { this.touch = true; if (!e.isPrimary) this.held.add('t' + e.pointerId) } else if (e.button === 0) this.held.add('mouse')
    })
    const up = e => { this.held.delete('mouse'); this.held.delete('t' + e.pointerId) }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    const sq = document.getElementById('squeeze')
    sq.addEventListener('pointerdown', e => { e.preventDefault(); sq.setPointerCapture(e.pointerId); this.held.add('btn') })
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) sq.addEventListener(t, () => this.held.delete('btn'))
    addEventListener('keydown', e => {
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { this.held.add('space'); e.preventDefault() }
      if (/^(Arrow|Key[WASD])/.test(e.code)) this.keys.add(e.code)
    })
    addEventListener('keyup', e => { if (e.code === 'Space') this.held.delete('space'); this.keys.delete(e.code) })
    addEventListener('blur', () => { this.held.clear(); this.keys.clear() })
  }

  get tight() { return this.held.size > 0 }

  update(dt, magnets) {
    const k = this.keys
    const dx = (k.has('ArrowRight') || k.has('KeyD')) - (k.has('ArrowLeft') || k.has('KeyA'))
    const dy = (k.has('ArrowUp') || k.has('KeyW')) - (k.has('ArrowDown') || k.has('KeyS'))
    if (dx || dy) {
      this.ndc.x = THREE.MathUtils.clamp(this.ndc.x + dx * dt * 1.5 / Math.max(1, this.camera.aspect * 0.7), -0.98, 0.98)
      this.ndc.y = THREE.MathUtils.clamp(this.ndc.y + dy * dt * 1.7, -0.95, 0.9)
    }
    this.cast()
    // прилипание к целям, чтобы не выцеливать пиксели
    const lim = this.touch ? 62 : 44
    let best = lim, pick = null
    const p = new V3()
    for (const m of magnets) {
      p.copy(m).project(this.camera)
      const d = Math.hypot((p.x - this.ndc.x) * innerWidth / 2, (p.y - this.ndc.y) * innerHeight / 2)
      if (d < best) { best = d; pick = m }
    }
    if (pick) this.target.copy(pick)
    else {
      this.target.copy(this.hit).addScaledVector(this.normal, 0.32)
      this.target.y = Math.max(0.34, this.target.y)
      this.target.z = Math.max(0.3, this.target.z)
    }
    this.snapped = !!pick
  }

  cast() {
    this.ray.setFromCamera(this.ndc, this.camera)
    const o = this.ray.ray.origin, d = this.ray.ray.direction
    let t = Infinity
    const n = this.normal
    const plane = (tt, x, y, z) => { if (tt > 0 && tt < t) { t = tt; n.set(x, y, z) } }
    plane(-o.y / d.y, 0, 1, 0)
    plane(-o.z / d.z, 0, 0, 1)
    plane((-5.2 - o.x) / d.x, 1, 0, 0)
    plane((5.2 - o.x) / d.x, -1, 0, 0)
    for (const b of SOLIDS) {
      let t0 = 0, t1 = Infinity, ax = 0
      const lo = [b[0], b[2], b[4]], hi = [b[1], b[3], b[5]], oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z]
      for (let i = 0; i < 3; i++) {
        let a = (lo[i] - oo[i]) / dd[i], c = (hi[i] - oo[i]) / dd[i]
        if (a > c) [a, c] = [c, a]
        if (a > t0) { t0 = a; ax = i }
        t1 = Math.min(t1, c)
      }
      if (t0 < t1 && t0 > 0 && t0 < t) {
        t = t0
        n.set(0, 0, 0).setComponent(ax, -Math.sign(dd[ax]))
      }
    }
    this.hit.copy(o).addScaledVector(d, Math.min(t, 30))
  }
}
