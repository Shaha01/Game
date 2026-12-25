// Всё, что поверх кадра: талоны с числом пчёл, подсказки, меню, итоги.
import * as THREE from 'three'

const $ = id => document.getElementById(id)
const p = new THREE.Vector3()

const HINTS = {
  0: ['Наведи рой на цветы у двери: пчёлы сами понесут нектар в соты', 'Проведи рой к цветам у двери: пчёлы сами понесут нектар в соты'],
  2: ['Звонит телефон. Наведи на него рой, зажми кнопку мыши и держи, пока не замолчит', 'Звонит телефон. Подведи к нему рой и держи «Сжать рой», пока не замолчит'],
  3: ['Шум роняет пчёл. Пролети над упавшими, чтобы их поднять', 'Шум роняет пчёл. Пролети над упавшими, чтобы их поднять'],
  4: ['Посетителя можно ужалить тем же зажатием, но он уйдёт вместе с едой, а ты потеряешь пчёл', 'Посетителя можно ужалить тем же сжатием, но он уйдёт вместе с едой, а ты потеряешь пчёл'],
}

export class UI {
  constructor() {
    this.box = $('tickets')
    this.map = new Map()
    $('year').textContent = new Date().getFullYear()
  }

  hint(text) {
    const h = $('hint')
    if (h.dataset.t === text) return
    h.dataset.t = text
    h.classList.toggle('on', !!text)
    if (text) h.textContent = text
  }

  lesson(n, touch) { this.hint(HINTS[n]?.[touch ? 1 : 0] || '') }

  /** Талон: сколько пчёл нужно. Кольцо: сколько осталось сладкого. */
  marks(g, camera) {
    const seen = new Set()
    const put = (key, pos, cls, dy) => {
      let el = this.map.get(key)
      if (!el) {
        el = document.createElement('div')
        el.className = cls
        el.innerHTML = cls.startsWith('need') ? '<b></b><i></i>' : ''
        this.box.append(el)
        this.map.set(key, el)
      }
      seen.add(key)
      p.copy(pos); p.y += dy
      p.project(camera)
      el.style.transform = `translate(${((p.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - p.y) / 2 * innerHeight).toFixed(1)}px)`
      return el
    }
    if (g.state === 'play') {
      if (g.officer.state === 'sleep') {
        const z = put('zzz', g.officer.head, 'zzz', 0.1)
        if (!z.firstChild) z.innerHTML = '<u>z</u><u>z</u><u>Z</u>'
        z.style.setProperty('--n', (1 - g.officer.level / 100).toFixed(2))
      }
      for (const a of g.actions()) {
        const el = put(a, a.pos, 'need need--' + a.kind, a.kind === 'guest' ? 0.62 : a.id === 'karaoke' ? 0.75 : 0.34)
        const near = a.have > 8
        const t = near ? `${a.have}/${a.need}` : String(a.need)
        if (el.dataset.t !== t) { el.dataset.t = t; el.firstChild.textContent = t }
        el.classList.toggle('ok', a.have >= a.need)
        el.classList.toggle('near', near)
        el.lastChild.style.transform = `scaleX(${Math.min(1, a.progress).toFixed(3)})`
      }
      for (const f of g.foods) {
        const el = put(f, f.pos, 'sweet', 0.02)
        el.style.setProperty('--k', Math.max(0, f.left / f.max).toFixed(3))
        el.classList.toggle('empty', f.left < 1)
      }
    }
    for (const [k, el] of this.map) if (!seen.has(k)) { el.remove(); this.map.delete(k) }
  }

  vote(v) {
    $('vote').hidden = !v
    if (!v) return
    for (const [id, q, n, o] of [['va', v.a, v.na, v.nb], ['vb', v.b, v.nb, v.na]]) {
      const e = $(id)
      e.children[0].textContent = q.title
      e.children[1].textContent = q.text
      e.children[2].textContent = n
      e.classList.toggle('lead', n >= o)
      e.style.setProperty('--t', (v.t / 8).toFixed(3))
    }
  }

  over(r, best) {
    $('oh').textContent = { full: 'Соты полны', dawn: 'Не успели', lost: 'Рой распался' }[r.how]
    $('op').textContent = {
      full: 'Рой остаётся. Утром дежурный найдёт на журнале каплю мёда и никому об этом не скажет.',
      dawn: 'Рассвело, а соты ещё не полны. Рой снялся и полетел искать место потише.',
      lost: 'Пчёл осталось слишком мало, чтобы согреть соты.',
    }[r.how]
    const rows = [['Время', r.time], ['Соты', `${r.cells} из ${r.total}`], ['Пчёл в рое', r.bees], ['Потеряно', r.lost], ['Ужалено посетителей', r.stung], ['Выключено рассадников шума', r.silenced], ['Очки', best.isNew ? `${r.score}, рекорд` : `${r.score}, рекорд ${best.score}`]]
    $('ot').replaceChildren(...rows.map(([a, b]) => {
      const tr = document.createElement('tr')
      const th = document.createElement('th'), td = document.createElement('td')
      th.scope = 'row'
      th.textContent = a; td.textContent = b
      tr.append(th, td)
      return tr
    }))
  }
}
