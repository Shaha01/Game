// Табло очереди над сотами: время, пчёлы, соты, сон дежурного и бегущая строка.
// Рисуется точками на canvas 192×29 и используется дважды: в зале и поверх экрана на телефоне.
import * as THREE from 'three'
import { drawText, textWidth } from './font5x7.js'

const W = 192, H = 29
const RED = '#ff4a2e', AMBER = '#ffb02e', DIM = '#3a1a10', GREEN = '#7dff6a', WARM = '#ffe3a8'

export class Board {
  constructor(layout) {
    this.canvas = document.createElement('canvas')
    this.canvas.width = W
    this.canvas.height = H
    this.c = this.canvas.getContext('2d')
    this.tex = new THREE.CanvasTexture(this.canvas)
    this.tex.colorSpace = THREE.SRGBColorSpace
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter
    this.tex.generateMipmaps = false
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(layout.board.w, layout.board.h), new THREE.ShaderMaterial({
      uniforms: { t: { value: this.tex } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D t; varying vec2 u;
        void main(){ vec2 g=u*vec2(${W}.,${H}.); vec2 f=fract(g)-.5; vec3 c=texture2D(t,(floor(g)+.5)/vec2(${W}.,${H}.)).rgb;
        float px=fwidth(g.y); float m=smoothstep(.46+px*.5,.40-px*.5,length(f)); m=mix(m,.78,smoothstep(.3,.75,px));
        gl_FragColor=vec4(vec3(.012,.010,.012)+c*c*m*1.7,1.);
        #include <colorspace_fragment>
        }`,
    }))
    this.mesh.position.set(layout.board.x, layout.board.z, 0.161)
    this.queue = []
    this.cur = null
    this.acc = 0
  }

  say(s, urgent) {
    if (this.cur?.s === s || this.queue.some(q => q.s === s)) return
    if (urgent) { this.queue = []; this.cur = null }
    this.queue.push({ s, x: null, hold: 0, urgent })
    if (this.queue.length > 3) this.queue.shift()
  }

  clear() { this.queue = []; this.cur = null }

  /** d: { time, bees, cells, total, sleep 0..1, awake, idle } */
  update(dt, d) {
    this.acc += dt
    if (this.acc < 1 / 30) return
    const st = this.acc
    this.acc = 0
    this.blink = (this.blink || 0) + st
    const c = this.c
    c.fillStyle = '#000'
    c.fillRect(0, 0, W, H)
    const [hh, mm] = d.time.split(':')
    drawText(c, hh, 3, 2, RED, 2)
    if (this.blink % 1 < 0.6 || d.idle) { c.fillStyle = RED; c.fillRect(28, 6, 2, 2); c.fillRect(28, 11, 2, 2) }
    drawText(c, mm, 33, 2, RED, 2)
    drawText(c, 'ПЧЁЛЫ', 66, 1, d.bees < 40 && this.blink % 0.6 < 0.3 ? RED : WARM)
    drawText(c, String(d.bees), 102, 1, d.bees < 40 ? RED : WARM)
    drawText(c, 'СОТЫ', 66, 10, AMBER)
    drawText(c, `${d.cells}/${d.total}`, 96, 10, AMBER)
    drawText(c, d.awake ? 'НЕ СПИТ!' : 'СОН', 138, 1, d.awake ? (this.blink % 0.4 < 0.2 ? RED : AMBER) : GREEN)
    for (let i = 0; i < 17; i++) {
      const left = d.awake ? 0 : 17 * (1 - d.sleep)
      c.fillStyle = i < left ? (left < 5 ? RED : left < 10 ? AMBER : GREEN) : DIM
      c.fillRect(138 + i * 3, 10, 2, 7)
    }
    if (!this.cur && this.queue.length) {
      this.cur = this.queue.shift()
      const w = textWidth(this.cur.s)
      this.cur.w = w
      this.cur.fit = w <= W - 4
      this.cur.x = this.cur.fit ? Math.round((W - w) / 2) : W
      this.cur.t = 0
    }
    if (this.cur) {
      const q = this.cur
      q.t += st
      if (!q.fit) q.x -= st * 62
      if (!q.urgent || q.t % 0.36 < 0.24 || q.t > 1.4) drawText(c, q.s, Math.round(q.x), 19, q.urgent ? RED : GREEN)
      if (q.fit ? q.t > (q.urgent ? 2.6 : 2.4) : q.x < -q.w) this.cur = null
    }
    this.tex.needsUpdate = true
  }
}
