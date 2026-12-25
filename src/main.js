import './style.css'
import * as THREE from 'three'
import { B } from './config.js'
import { loadWorld, shared } from './world.js'
import { Swarm, NONE, FLY, LETTER, LEAVE } from './swarm.js'
import { letterPoints } from './letters.js'
import { Puppets } from './actors.js'
import { Board } from './board.js'
import { Game } from './game.js'
import { Sound } from './audio.js'
import { Input } from './input.js'
import { UI } from './ui.js'

const $ = id => document.getElementById(id)
const canvas = $('view')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.toneMapping = THREE.AgXToneMapping
renderer.toneMappingExposure = 1.2
renderer.setClearColor(0x0c0a0a)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(31.5, 1, 0.5, 60)

// живой свет для кукол и пчёл, подобран под запечённый
const hemi = new THREE.HemisphereLight(0xe9f6e6, 0x8a2f20, 1.7)
const sun = new THREE.DirectionalLight(0xeefbea, 1.5)
sun.position.set(-1.5, 6, 5)
const glow = new THREE.PointLight(0xffa030, 0, 5.5, 1.4)
glow.position.set(0, 2.2, 0.9)
// в меню камера видит, где кончается пол: край уходит в темноту
const edge = new THREE.Mesh(new THREE.PlaneGeometry(40, 16).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uA: { value: 1 }, uZ: { value: 0 } },
  vertexShader: 'varying float z; void main(){ vec4 w = modelMatrix * vec4(position, 1.); z = w.z; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'varying float z; uniform float uA, uZ; void main(){ gl_FragColor = vec4(.012, .0015, .001, uA * smoothstep(uZ - 1.1, uZ - .04, z)); }',
}))
const dawn = new THREE.DirectionalLight(0xffb890, 0)
dawn.position.set(4, 3, -3)
scene.add(hemi, sun, glow, dawn)

const world = await loadWorld(renderer, k => { $('loadn').textContent = Math.round(k * 100) })
scene.add(world.group, edge)
const floorEnd = new THREE.Box3().setFromObject(world.group.getObjectByName('floor')).max.z
edge.material.uniforms.uZ.value = floorEnd
edge.position.set(0, 0.004, floorEnd + 6.5)
const geo = n => world.actors.getObjectByName(n).geometry
const swarm = new Swarm(scene, geo('bee_body'), geo('bee_wings'))
const board = new Board(world.layout)
scene.add(board.mesh)
const audio = new Sound()
const game = new Game({ scene, swarm, puppets: new Puppets(world.actors), audio, board, layout: world.layout })
const input = new Input(canvas, camera)
const ui = new UI()

// ---------- камера ----------

const view = { x: 0, base: new THREE.Vector3(0, 6.55, 12.2), look: new THREE.Vector3(0, 0.9, 2.1), pan: 0, menu: 1, at: new THREE.Vector3(), to: new THREE.Vector3(), portrait: false }

function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 11.4
  view.pan = Math.max(0, 5.0 - half)
  view.portrait = camera.aspect < 1.25
  const led = $('led')
  if (view.portrait && !led.firstChild) led.append(board.canvas)
  board.mesh.visible = !view.portrait        // на телефоне табло лежит поверх экрана
  document.body.classList.toggle('portrait', view.portrait)
  if (mode === 'menu') spell()
}

// в меню камера смотрит на пол: слово лежит на красной мастике
const FLOOR = { cam: new THREE.Vector3(), look: new THREE.Vector3(), x: 0, z: 0, k: 1 }

function aim(dt) {
  const want = THREE.MathUtils.clamp(swarm.center.x / 4.2, -1, 1) * view.pan
  view.x += ((mode === 'menu' ? 0 : want) - view.x) * (1 - Math.exp(-dt * 3.2))
  view.menu += ((mode === 'menu' ? 1 : 0) - view.menu) * (1 - Math.exp(-dt * 2.6))
  const m = view.menu
  const s = game.shake * 0.05
  const drift = Math.sin(clock * 0.25) * 0.05
  view.at.set(view.x + drift + (Math.random() - 0.5) * s, view.base.y + (Math.random() - 0.5) * s, view.base.z).lerp(FLOOR.cam, m)
  view.to.set(view.x + drift * 0.4, view.look.y, view.look.z).lerp(FLOOR.look, m)
  camera.position.copy(view.at)
  camera.lookAt(view.to)
  camera.updateMatrixWorld()
  edge.visible = m > 0.01
  edge.material.uniforms.uA.value = m
}

// ---------- название из пчёл ----------

function spell() {
  const tall = view.portrait
  const { pts, W, H } = letterPoints(tall ? ['ТИ', 'ШЕ'] : ['ТИШЕ'], 940)
  const k = tall ? 0.92 : 1.32
  const cx = tall ? -0.55 : -1.3, cz = tall ? 5.3 : 5.62
  // слово встаёт в свободное место над текстом меню: отодвигаем камеру, пока оно не влезет по ширине и высоте
  const a = THREE.MathUtils.degToRad(tall ? 58 : 47)
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const free = THREE.MathUtils.clamp(document.querySelector('.menu__body').getBoundingClientRect().top / innerHeight, 0.25, 0.7)
  const d = Math.max(W * k / 2 / 0.86 / (t * camera.aspect), H * k * 1.12 * Math.sin(a) / 2 / (t * free * 0.74), 5)
  const n = (1 - free * 1.06) * t
  const shift = n * d / (Math.sin(a) - n * Math.cos(a))
  FLOOR.look.set(cx, 0, cz + shift)
  FLOOR.cam.set(cx, Math.sin(a) * d, cz + shift + Math.cos(a) * d)
  view.x = 0; view.menu = 1; aim(0)
  swarm.letterScale = tall ? 0.62 : 0.74
  const q = new THREE.Vector3()
  for (let i = 0; i < swarm.n; i++) {
    const l = pts[i]
    if (!l) { if (swarm.st[i] === LETTER) swarm.st[i] = NONE; continue }
    q.set(cx + l.x * k, 0.035, cz - l.y * k * 1.12)
    const a = i * 3
    if (swarm.st[i] !== LETTER) {
      swarm.st[i] = LETTER
      const s = Math.random() * 6.28
      swarm.pos.set([q.x + Math.cos(s) * 3, 0.3 + Math.random() * 2, q.z + Math.sin(s) * 3], a)
    }
    swarm.goal.set([q.x, q.y, q.z], a)
    swarm.dir.set([l.dx, 0, -l.dy], a)
  }
}

// ---------- режимы ----------

let mode = 'load'
let clock = 0
let quality = 2
const best = () => JSON.parse(localStorage.getItem('tishe.best') || 'null')

function show(id) { for (const s of ['menu', 'over', 'pause']) $(s).hidden = s !== id }

function menu() {
  mode = 'menu'
  game.reset()
  game.state = 'menu'
  swarm.reset()
  show('menu')
  $('tools').hidden = true
  $('squeeze').hidden = true
  $('led').hidden = true
  const b = best()
  $('best').textContent = b ? `Рекорд: ${b.score}, соты ${b.cells} из ${b.total}` : ''
  spell()
}

function start() {
  audio.unlock()
  const fromMenu = mode === 'menu'
  if (!fromMenu) swarm.reset()
  swarm.lost = 0; swarm.born = 0
  game.start()
  if (fromMenu) {
    // буквы рассыпаются: часть пчёл становится роем, остальные улетают в дверь
    let kept = 0
    const order = [...Array(swarm.n).keys()].sort(() => Math.random() - 0.5)
    for (const i of order) {
      if (swarm.st[i] !== LETTER) continue
      const a = i * 3
      swarm.vel.set([(Math.random() - 0.5) * 5, 2 + Math.random() * 4, -Math.random() * 4], a)
      if (kept < B.startBees) { swarm.st[i] = FLY; kept++ } else {
        swarm.st[i] = LEAVE
        const win = Math.random() < 0.4
        swarm.goal.set(win ? [2.3, 2, 0] : [-4.1, 1.2, 0], a)
      }
    }
  } else for (let i = 0; i < B.startBees; i++) swarm.spawn((Math.random() - 0.5) * 1.6, 2 + Math.random() * 0.5, 0.5)
  mode = 'play'
  show(null)
  $('tools').hidden = false
  $('squeeze').hidden = !input.touch
  $('led').hidden = !view.portrait
  canvas.focus?.()
}

function pause(on) {
  if (on && mode === 'play') { mode = 'pause'; show('pause'); $('resume').focus() } else if (!on && mode === 'pause') { mode = 'play'; show(null) }
}

game.onOver = r => {
  const b = best()
  const isNew = !b || r.score > b.score
  if (isNew) localStorage.setItem('tishe.best', JSON.stringify({ score: r.score, cells: r.cells, total: r.total }))
  ui.over(r, { isNew, score: b?.score || 0 })
  if (r.how === 'lost' || r.how === 'dawn') {
    for (let i = 0; i < swarm.n; i++) if (swarm.st[i] === FLY) { swarm.st[i] = LEAVE; swarm.goal.set([2.3, 2, 0], i * 3) }
  }
  $('tools').hidden = true
  $('squeeze').hidden = true
  overT = 1.9
}
let overT = 0

$('start').onclick = start
$('again').onclick = start
$('tomenu').onclick = menu
$('resume').onclick = () => pause(false)
$('quit').onclick = menu
$('bp').onclick = () => pause(true)
const mute = () => { audio.setMuted(!audio.muted); $('bm').classList.toggle('off', audio.muted) }
$('bm').onclick = mute
$('bm').classList.toggle('off', audio.muted)
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') pause(mode === 'play')
  if (e.code === 'KeyM') mute()
})
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) })
addEventListener('resize', resize)

// ---------- свет ночи ----------

const L = { tube: 0.2, street: 1, honey: 0.6, dawn: 0, flick: 1 }
const cA = new THREE.Color(), cNight = new THREE.Color(1, 1, 1), cDawn = new THREE.Color(3.4, 1.9, 1.35)
function light(dt) {
  const k = 1 - Math.exp(-dt * 1.8)
  const fill = game.cells / world.layout.cells.length
  const over = game.state === 'over'
  const h = game.hour
  L.tube += ((mode === 'menu' ? 0.62 : over ? 0.62 : 1) - L.tube) * k
  L.dawn += ((over ? 1 : mode === 'menu' ? 0 : THREE.MathUtils.smoothstep(h, 28.8, 30) * 0.75) - L.dawn) * k
  L.honey += ((mode === 'menu' ? 0.9 : 0.12 + fill * 1.25) - L.honey) * k
  L.flick = game.shake > 0.35 || Math.sin(clock * 0.37) > 0.997 ? 0.72 + Math.random() * 0.25 : 1
  const t = L.tube * L.flick
  shared.uTube.value.setRGB(t, t * (1 - L.dawn * 0.13), t * (1 - L.dawn * 0.26))   // к рассвету лампы проигрывают тёплому свету
  shared.uStreet.value.copy(cA.copy(cNight).lerp(cDawn, L.dawn)).multiplyScalar(1 + L.dawn * 3.2)
  shared.uHoney.value.setScalar(L.honey)
  world.tubeMat.color.setRGB(0.3 + 2.4 * t, 0.3 + 2.8 * t, 0.3 + 2.5 * t)
  hemi.intensity = 0.35 + 1.45 * t
  sun.intensity = 1.55 * t + (mode === 'menu' ? 1.1 : 0)
  glow.intensity = L.honey * 5
  dawn.intensity = L.dawn * 2.2
  game.honeyMat.uniforms.uL.value = 0.72 + 0.28 * Math.min(1, t + L.dawn)
}

// ---------- кадр ----------

const magnets = []
function tick(dt) {
  clock += dt
  if (mode === 'play') {
    magnets.length = 0
    if (game.state === 'play') {
      for (const a of game.actions()) magnets.push(a.pos)
      for (const f of game.foods) if (f.left > 1) magnets.push(f.pos)
    }
    input.update(dt, magnets)
    game.target.copy(input.target)
    game.tight = input.tight && game.state === 'play'
  }
  if (mode !== 'pause') game.update(dt)
}

function frame(dt) {
  aim(dt)
  light(dt)
  const playing = mode === 'play' && game.state !== 'over'
  const u = shared.uTarget.value
  if (playing) {
    const q = input.snapped ? input.target : input.hit
    u.set(q.x, q.y, q.z, game.tight ? 0.3 : 0.62)
    shared.uTargetC.value.setRGB(...(game.tight ? [0.9, 0.85, 0.7] : [0.5, 0.28, 0.04]))
  } else u.w = 0, u.y = -99
  shared.uShelter.value.set(game.shelter.x, game.shelter.y, game.shelter.z, game.shelter.r = game.stats.shelter)
  shared.uShelterA.value += ((playing ? 0.1 + Math.min(0.5, game.noise.list.length * 0.14) : 0) - shared.uShelterA.value) * Math.min(1, dt * 5)
  swarm.draw(dt, mode === 'menu' ? swarm.letterScale : 0.92)
  board.update(dt, {
    time: mode === 'menu' ? '22:00' : game.clock(), bees: mode === 'menu' ? B.startBees : swarm.alive(), cells: game.cells, total: world.layout.cells.length,
    sleep: game.officer.level / 100, awake: game.officer.state !== 'sleep', idle: mode === 'menu',
  })
  if (mode === 'menu' && !board.cur && !board.queue.length) board.say('СОБЛЮДАЙТЕ ТИШИНУ')
  ui.marks(mode === 'play' ? game : { state: '' }, camera)
  ui.vote(mode === 'play' ? game.vote : null)
  ui.lesson(playing && game.state === 'play' ? game.lesson : -1, input.touch)
  const v = game.target.distanceTo(swarm.center)
  audio.swarm(swarm.followers || 0, Math.min(5, v * 2), game.tight, mode === 'play' && game.state !== 'over')
  if (overT > 0 && (overT -= dt) <= 0) show('over')
  swarm.setVisible(mode !== 'menu')   // буквам отражение ни к чему, а кадр дешевле
  world.mirror.render(renderer, scene, camera)
  swarm.setVisible(true)
  renderer.render(scene, camera)
}

let last = 0, slow = 0
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016)
  last = now
  const n = Math.max(1, Math.ceil(dt / 0.02))
  for (let i = 0; i < n; i++) tick(dt / n)
  frame(dt)
  // если кадры долго не успевают, снижаем чёткость
  slow = dt > 0.026 ? slow + dt : Math.max(0, slow - dt * 0.5)
  if (slow > 3 && quality > 1) { quality = Math.max(1, quality - 0.5); slow = 0; resize() }
}

resize()
menu()
// шейдеры собираются до первого кадра, иначе игра замирает на старте
renderer.setRenderTarget(world.mirror.rt)
await renderer.compileAsync(scene, camera)
renderer.setRenderTarget(null)
await renderer.compileAsync(scene, camera)
$('load').remove()
renderer.setAnimationLoop(loop)

if (import.meta.env.DEV || location.hash === '#debug') {
  window.tishe = { game, swarm, input, camera, renderer, view, tick, frame, start, menu, L, stop: () => renderer.setAnimationLoop(null), go: () => renderer.setAnimationLoop(loop) }
}
