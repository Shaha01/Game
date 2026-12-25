// Зал: запечённый свет из Blender тремя слоями, отражение в натёртом полу и шум,
// который видно прямо на поверхностях.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const NW = 12
const BASE = import.meta.env.BASE_URL + 'assets/'

export const shared = {
  uWave: { value: Array.from({ length: NW }, () => new THREE.Vector4(0, -99, 0, 0)) },
  uWaveB: { value: Array.from({ length: NW }, () => new THREE.Vector4(0, 1, 0, 0)) },
  uWaveC: { value: Array.from({ length: NW }, () => new THREE.Color(1, 1, 1)) },
  uTube: { value: new THREE.Color(1, 1, 1) },
  uStreet: { value: new THREE.Color(1, 1, 1) },
  uHoney: { value: new THREE.Color(0, 0, 0) },
  uTarget: { value: new THREE.Vector4(0, -99, 0, 0.5) },
  uTargetC: { value: new THREE.Color(0, 0, 0) },
  uShelter: { value: new THREE.Vector4(0, 2.35, 0.2, 0) },
  uShelterA: { value: 0 },
}

export const WAVE_GLSL = /* glsl */`
#define NW ${NW}
uniform vec4 uWave[NW];
uniform vec4 uWaveB[NW];
uniform vec3 uWaveC[NW];
uniform vec4 uTarget;
uniform vec3 uTargetC;
uniform vec4 uShelter;
uniform float uShelterA;
vec3 noiseLight(vec3 p) {
  vec3 s = vec3(0.);
  float inside = smoothstep(uShelter.w + .02, uShelter.w - .25, distance(p, uShelter.xyz));
  for (int i = 0; i < NW; i++) {
    if (uWaveB[i].x <= 0.) continue;
    float x = uWave[i].w - distance(p, uWave[i].xyz);
    if (x < -.03 || x > .85) continue;
    float line = pow(.5 + .5 * cos(x * 6.2832 / .17), 5.) * exp(-x * 3.4) * smoothstep(-.03, 0., x);
    float fade = 1. - uWave[i].w / uWaveB[i].y;
    s += uWaveC[i] * line * clamp(uWaveB[i].x * 2.6, .35, 1.6) * smoothstep(0., .35, fade) * (1. - inside * .9);
  }
  return s;
}
vec3 marks(vec3 p) {
  float d = abs(distance(p, uTarget.xyz) - uTarget.w);
  float w = fwidth(d) * 1.2;
  vec3 c = uTargetC * smoothstep(w * 2., w, d);
  float h = abs(distance(p, uShelter.xyz) - uShelter.w);
  float hw = fwidth(h) * 1.1;
  c += vec3(1., .55, .12) * uShelterA * smoothstep(hw * 2., hw, h);
  return c;
}
`

// centroid: у тонких граней сглаживание иначе берёт свет из-за края развёртки, и рёбра идут точками
const VERT = /* glsl */`
attribute vec4 color;
centroid varying vec2 vUv;
varying vec3 vPos;
centroid varying vec3 vN;
centroid varying float vGloss;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  vPos = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vGloss = color.a;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const FRAG = /* glsl */`
centroid varying vec2 vUv;
varying vec3 vPos;
centroid varying vec3 vN;
centroid varying float vGloss;
uniform sampler2D tColor, tTube, tStreet, tHoney;
uniform vec3 uScale;
uniform vec3 uTube, uStreet, uHoney;
#ifdef FLOOR
uniform sampler2D tGloss, tMirror;
uniform mat4 uMirror;
#endif
${WAVE_GLSL}
vec3 light(sampler2D t, float k) { vec3 v = texture(t, vUv).rgb; return v * v * k; }
void main() {
  vec3 a = texture(tColor, vUv).rgb;
  vec3 L = light(tTube, uScale.x) * uTube + light(tStreet, uScale.y) * uStreet + light(tHoney, uScale.z) * uHoney;
  vec3 c = a * L;
  vec3 V = normalize(cameraPosition - vPos);
  #ifdef FLOOR
    float g = texture(tGloss, vUv).r;
    vec4 m = uMirror * vec4(vPos, 1.);
    vec2 q = m.xy / m.w * .5 + .5;
    float lod = mix(4.2, 1.6, g);
    vec2 e = exp2(lod) / vec2(textureSize(tMirror, 0)) * .6;
    vec3 r = textureLod(tMirror, q, lod).rgb * .4;
    r += (textureLod(tMirror, q + vec2(e.x, e.y * 1.8), lod).rgb + textureLod(tMirror, q - vec2(e.x, e.y * 1.8), lod).rgb
        + textureLod(tMirror, q + vec2(-e.x, e.y * 1.8), lod).rgb + textureLod(tMirror, q - vec2(-e.x, e.y * 1.8), lod).rgb) * .15;
    float f = .06 + .94 * pow(1. - max(V.y, 0.), 4.);
    c = c * (1. - f * g * .6) + r * f * g * 1.35;
  #else
    vec3 lamps[3] = vec3[3](vec3(-3.42, 3.22, .3), vec3(3.42, 3.22, .3), vec3(0., 4.6, 6.));
    float sp = 0.;
    for (int i = 0; i < 3; i++) {
      vec3 l = lamps[i] - vPos;
      vec3 h = normalize(normalize(l) + V);
      sp += pow(max(dot(vN, h), 0.), mix(12., 90., vGloss)) / (1. + dot(l, l) * .12);
    }
    c += sp * vGloss * .55 * uTube * vec3(.9, 1., .92);
  #endif
  vec3 n = noiseLight(vPos);
  c = c * (1. + n * .9) + n * .13;
  c += marks(vPos);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export async function loadWorld(renderer, onProgress) {
  const man = new THREE.LoadingManager()
  man.onProgress = (_, a, b) => onProgress?.(a / b)
  const gl = new GLTFLoader(man)
  const tl = new THREE.TextureLoader(man)
  const json = f => fetch(BASE + f).then(r => r.json())
  const tex = async (f, srgb) => {
    const t = await tl.loadAsync(BASE + f)
    t.flipY = false
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return t
  }
  const [layout, scales, room, actors] = await Promise.all([
    json('layout.json'), json('light.json'), gl.loadAsync(BASE + 'room.glb'), gl.loadAsync(BASE + 'actors.glb'),
  ])
  const group = new THREE.Group()
  const mirror = new Mirror()
  const parts = {}
  await Promise.all(['floor', 'props', 'shell'].map(async n => {
    const [c, t, s, h, g] = await Promise.all([
      tex(`${n}_color.webp`, true), tex(`${n}_tube.webp`), tex(`${n}_street.webp`), tex(`${n}_honey.webp`),
      n === 'floor' ? tex('floor_gloss.webp') : null,
    ])
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      defines: n === 'floor' ? { FLOOR: 1 } : {},
      uniforms: {
        ...shared,
        tColor: { value: c }, tTube: { value: t }, tStreet: { value: s }, tHoney: { value: h },
        uScale: { value: new THREE.Vector3(scales[n + '_tube'], scales[n + '_street'], scales[n + '_honey']) },
        ...(g ? { tGloss: { value: g }, tMirror: { value: mirror.rt.texture }, uMirror: { value: mirror.matrix } } : {}),
      },
    })
    const o = room.scene.getObjectByName(n)
    o.material = m
    o.matrixAutoUpdate = false
    o.updateMatrix()
    parts[n] = o
  }))
  for (const n in parts) group.add(parts[n])
  // сами трубки
  const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3, 2.7) })
  for (const x of [-3.42, 3.42]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.16, 10), tubeMat)
    t.rotation.z = Math.PI / 2
    t.position.set(x, 3.235, 0.095)
    group.add(t)
  }
  mirror.hide.push(parts.floor)
  return { group, layout, parts, mirror, tubeMat, actors: actors.scene }
}

/** Вид «из-под пола»: то, что отражается в мастике. */
class Mirror {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(768, 432, {
      type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    })
    this.cam = new THREE.PerspectiveCamera()
    this.matrix = new THREE.Matrix4()
    this.hide = []
    this.t = new THREE.Vector3()
  }

  render(renderer, scene, camera) {
    const c = this.cam
    camera.getWorldDirection(this.t)
    c.position.copy(camera.position)
    c.position.y *= -1
    c.up.set(0, -1, 0)
    c.lookAt(c.position.x + this.t.x, c.position.y - this.t.y, c.position.z + this.t.z)
    c.updateMatrixWorld()
    c.projectionMatrix.copy(camera.projectionMatrix)
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    this.matrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    for (const o of this.hide) o.visible = false
    renderer.setRenderTarget(this.rt)
    renderer.clear()
    renderer.render(scene, c)
    renderer.setRenderTarget(null)
    for (const o of this.hide) o.visible = true
  }
}

/** Краска из вершинных цветов + те же волны шума, что и на стенах. */
export function actorMaterial(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...extra })
  m.onBeforeCompile = s => {
    for (const k of ['uWave', 'uWaveB', 'uWaveC', 'uTarget', 'uTargetC', 'uShelter', 'uShelterA']) s.uniforms[k] = shared[k]
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + WAVE_GLSL)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 1. - .72 * vColor.a;')
      .replace('#include <opaque_fragment>', 'vec3 nl = noiseLight(vWP); outgoingLight = outgoingLight * (1. + nl * .9) + nl * .1;\n#include <opaque_fragment>')
  }
  return m
}
