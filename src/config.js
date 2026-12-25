// Все числа баланса в одном месте.
export const B = {
  startBees: 140,
  minBees: 12,          // меньше — рой распадается
  maxBees: 420,
  hourSec: 38,          // секунд реального времени на игровой час
  startHour: 22,
  endHour: 30,          // 06:00
  nectarPerCell: 45,
  beesPerCell: 2,

  looseR: 0.62,
  tightR: 0.24,
  speed: 5.2,
  tightSpeed: 0.72,
  collectTime: 1.0,
  unloadTime: 0.22,

  dazedLife: 18,
  regrow: 2.4,          // раз в столько секунд соты дают пчелу, если рой меньше стартового
  pickupR: 1.25,
  tightDaze: 0.22,      // во сколько раз ком устойчивее к шуму
  shelterR: 1.35,       // у сот шум не страшен
  waveSpeed: 4.4,

  stingCost: 12,
  stingTime: 1.0,
  switchTime: 0.9,

  sleepDecay: 0.9,      // в секунду
  sleepGain: 5.5,       // за единицу громкости
  sprayTime: 5.5,
}

// Кто приходит: шум, сколько пчёл нужно, чтобы прогнать, и что приносит.
export const GUESTS = {
  A: { name: 'ТЁТЯ С ГРОМКОЙ СВЯЗЬЮ', every: 2.5, power: 0.30, range: 2.7, need: 45, sound: 'chatter' },
  B: { name: 'ПАРЕНЬ С ИГРОЙ', every: 1.7, power: 0.20, range: 2.1, need: 40, sound: 'arcade' },
  C: { name: 'ВОДИТЕЛЬ С КОЛОНКОЙ', every: 1.3, power: 0.20, range: 3.0, need: 55, sound: 'boom' },
  D: { name: 'ДЕД. БУДЕТ ХРАПЕТЬ', every: 4.2, power: 0.52, range: 2.5, need: 50, sound: 'snore' },
}
export const GUEST_STAY = 44

export const FOODS = {
  soda: { node: 'food_soda', amount: 320, name: 'ЛИМОНАД' },
  mango: { node: 'food_mango', amount: 400, name: 'МАНГО' },
  banana: { node: 'food_banana', amount: 360, name: 'БАНАНЫ В КАРАМЕЛИ' },
  cake: { node: 'food_cake', amount: 520, name: 'ТОРТ' },
  tray: { node: 'food_tray', amount: 1000, name: 'ПОДНОС СЛАДОСТЕЙ' },
}

export const DEVICES = {
  phone: { need: 30, every: 1.5, power: 0.26, range: 3.0, life: 15, sound: 'phone', title: 'ЗВОНИТ ТЕЛЕФОН' },
  radio: { need: 35, every: 2.6, power: 0.30, range: 2.8, life: 40, sound: 'radio', title: 'РАЦИЯ' },
  tv: { need: 45, every: 1.9, power: 0.27, range: 3.6, life: 60, sound: 'tv', title: 'ТЕЛЕВИЗОР: ФИНАЛ ПО БАСКЕТБОЛУ' },
  karaoke: { need: 80, every: 2.2, power: 0.55, range: 5.6, life: 999, sound: 'karaoke', title: 'УЛИКА №1 ВКЛЮЧИЛАСЬ: КАРАОКЕ' },
  rooster: { need: 60, every: 8, power: 0.55, range: 5.0, life: 999, sound: 'rooster', title: 'УЛИКА №4: ПЕТУХ' },
}

// Расписание ночи: [час, событие, параметры]
export const NIGHT = [
  [22.42, 'device', 'phone'],
  [22.72, 'guest', ['A', 'soda', 4]],
  [23.15, 'guest', ['B', 'banana', 1]],
  [23.45, 'device', 'radio'],
  [23.72, 'bike'],
  [23.85, 'guest', ['D', 'mango', 7]],
  [24.0, 'vote'],
  [24.2, 'gecko'],
  [24.35, 'device', 'tv'],
  [24.55, 'guest', ['C', 'cake', 3]],
  [24.9, 'guest', ['A', 'banana', 6]],
  [25.2, 'bike'],
  [25.35, 'device', 'phone'],
  [25.5, 'guest', ['B', 'mango', 0]],
  [25.8, 'guest', ['D', 'soda', 5]],
  [26.0, 'vote'],
  [26.15, 'device', 'radio'],
  [26.3, 'guest', ['C', 'mango', 7]],
  [26.5, 'gecko'],
  [26.65, 'bike'],
  [26.75, 'guest', ['A', 'cake', 2]],
  [27.0, 'device', 'tv'],
  [27.2, 'guest', ['B', 'soda', 3]],
  [27.4, 'device', 'phone'],
  [27.6, 'guest', ['D', 'banana', 6]],
  [28.0, 'vote'],
  [28.12, 'family'],
  [28.3, 'device', 'karaoke'],
  [28.75, 'bike'],
  [28.9, 'device', 'rooster'],
  [29.05, 'gecko'],
  [29.2, 'guest', ['B', 'cake', 6]],
  [29.4, 'device', 'radio'],
  [29.5, 'bike'],
]

export const PERKS = [
  { id: 'wax', title: 'Толстый воск', text: 'Тихая зона у сот в полтора раза шире', apply: s => { s.shelter *= 1.5 } },
  { id: 'sac', title: 'Большой зобик', text: 'Пчела уносит в полтора раза больше сладкого', apply: s => { s.carry *= 1.5 } },
  { id: 'wings', title: 'Крепкие крылья', text: 'Рой летает на четверть быстрее', apply: s => { s.speed *= 1.25 } },
  { id: 'nurse', title: 'Няньки', text: 'Упавшие держатся на полу вдвое дольше', apply: s => { s.life = 2 } },
  { id: 'guard', title: 'Меткие сторожа', text: 'Укус стоит пять пчёл вместо двенадцати', apply: s => { s.sting = 5 } },
  { id: 'brood', title: 'Большой расплод', text: 'Сразу +35 пчёл и по три за ячейку', apply: (s, g) => { s.brood = 3; g.swarm.hatch(35) } },
  { id: 'plug', title: 'Воск в ушах', text: 'Шум роняет на треть меньше пчёл', apply: s => { s.daze *= 0.65 } },
  { id: 'tongue', title: 'Длинный хоботок', text: 'Нектар собирается вдвое быстрее', apply: s => { s.collect *= 2 } },
]
