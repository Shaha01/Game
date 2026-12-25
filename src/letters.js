// Название игры выложено пчёлами. Буквы Т, И, Ш, Е состоят из прямых штрихов.
const STROKES = {
  Т: [[0, 1, 1, 1], [0.5, 1, 0.5, 0]],
  И: [[0, 1, 0, 0], [0, 0.08, 1, 0.92], [1, 1, 1, 0]],
  Ш: [[0, 1, 0, 0], [0.62, 1, 0.62, 0], [1.24, 1, 1.24, 0], [0, 0, 1.24, 0]],
  Е: [[0, 1, 0, 0], [0, 1, 0.8, 1], [0, 0.52, 0.66, 0.52], [0, 0, 0.8, 0]],
}
const WIDTH = { Т: 1, И: 1, Ш: 1.24, Е: 0.8 }

/** Точки { x, y, dx, dy } для строк текста; высота буквы = 1. */
export function letterPoints(lines, count) {
  const ratio = 0.86 // ширина буквы относительно высоты
  const gap = 0.36
  const segs = []
  let total = 0
  const widths = lines.map(l => [...l].reduce((w, c) => w + WIDTH[c] * ratio + gap, -gap))
  const W = Math.max(...widths)
  lines.forEach((line, li) => {
    let x = -widths[li] / 2
    const y0 = (lines.length - 1) * 0.68 - li * 1.36 - 0.5
    for (const c of line) {
      for (const [a, b, d, e] of STROKES[c]) {
        const s = { x0: x + a * ratio, y0: y0 + b, x1: x + d * ratio, y1: y0 + e }
        s.len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0)
        total += s.len
        segs.push(s)
      }
      x += WIDTH[c] * ratio + gap
    }
  })
  const pts = []
  const rows = 4, thick = 0.19
  for (const s of segs) {
    const n = Math.max(3, Math.round(count * s.len / total / rows))
    const dx = (s.x1 - s.x0) / s.len, dy = (s.y1 - s.y0) / s.len
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5 + (r % 2 ? 0.25 : -0.25) + (Math.random() - 0.5) * 0.5) / n
        const q = ((r + 0.5) / rows - 0.5) * thick + (Math.random() - 0.5) * 0.024
        const a = (Math.random() - 0.5) * 1.5 + (Math.random() < 0.4 ? Math.PI : 0)
        const ca = Math.cos(a), sa = Math.sin(a)
        pts.push({ x: s.x0 + dx * s.len * t - dy * q, y: s.y0 + dy * s.len * t + dx * q, dx: dx * ca - dy * sa, dy: dx * sa + dy * ca })
      }
    }
  }
  return { pts, W, H: lines.length * 1.36 - 0.36 }
}
