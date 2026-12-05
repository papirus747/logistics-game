// Hubbub prototype levels.
// Map legend: '.' empty, '#' house (blocked), '~' water (blocked),
// 'A'-'D' warehouse of colour 0-3, 'a'-'d' receiver of colour 0-3.
// spawns: buildings that appear later; their cells are reserved from the start.
window.HUBBUB_LEVELS = [
  {
    name: { ru: 'Первая смена', en: 'First shift' },
    hint: { ru: 'Проведи пальцем/мышью от склада к домику того же цвета', en: 'Drag from a warehouse to a receiver of the same colour' },
    budget: 34, bridges: 0, goal: 35, time: 150, interval: 3.0,
    map: [
      '............',
      '..#......#..',
      '............',
      '..A......a..',
      '............',
      '.....#......',
      '............',
      '............',
    ],
    spawns: [
      { t: 40, kind: 'W', color: 1, x: 2, y: 6 },
      { t: 40, kind: 'R', color: 1, x: 9, y: 6 },
    ],
  },
  {
    name: { ru: 'Час пик', en: 'Rush hour' },
    hint: { ru: 'Лента везёт 1 ящик в секунду. Склад ускоряется — построй вторую ленту', en: 'A belt moves 1 crate per second. Warehouses speed up, so add a second belt' },
    budget: 38, bridges: 0, goal: 90, time: 150, interval: 1.35,
    map: [
      '............',
      '.....#......',
      '.A.......a..',
      '.....#......',
      '.....#...a..',
      '............',
      '..#.........',
      '............',
    ],
    spawns: [
      { t: 50, kind: 'W', color: 1, x: 1, y: 6, interval: 2.6 },
      { t: 50, kind: 'R', color: 1, x: 10, y: 6 },
    ],
  },
  {
    name: { ru: 'Перекрёсток', en: 'Crossroads' },
    hint: { ru: 'Ленты не пересекаются. Перекинь ленту мостом поперёк прямой чужой ленты', en: 'Belts cannot cross. Use a bridge to go straight across another straight belt' },
    budget: 42, bridges: 3, goal: 80, time: 160, interval: 2.3,
    map: [
      '............',
      '.A.......b..',
      '....#..#....',
      '............',
      '............',
      '....#..#....',
      '.B.......a..',
      '............',
    ],
    spawns: [
      { t: 60, kind: 'W', color: 2, x: 5, y: 0, interval: 2.6 },
      { t: 60, kind: 'R', color: 2, x: 6, y: 7 },
    ],
  },
  {
    name: { ru: 'Залив', en: 'The bay' },
    hint: { ru: 'По воде лент не построить. Следи за новыми зданиями', en: 'No belts on water. Watch for new buildings' },
    budget: 50, bridges: 3, goal: 110, time: 180, interval: 2.4,
    map: [
      '#....##....#',
      '.A........b.',
      '....#..#....',
      '..~~~..~~~..',
      '..~~~..~~~..',
      '....#..#....',
      '.B........a.',
      '#....##....#',
    ],
    spawns: [
      { t: 40, kind: 'W', color: 2, x: 3, y: 0, interval: 2.6 },
      { t: 40, kind: 'R', color: 2, x: 8, y: 7 },
      { t: 90, kind: 'R', color: 0, x: 10, y: 3 },
    ],
  },
  {
    name: { ru: 'Большой порт', en: 'Big port' },
    hint: { ru: 'Четыре цвета, все маршруты пересекаются. Экономь клетки', en: 'Four colours, every route crosses. Save your cells' },
    budget: 62, bridges: 5, goal: 140, time: 180, interval: 2.6,
    map: [
      '............',
      '.A..#..#..b.',
      '.....##.....',
      '............',
      '............',
      '.....##.....',
      '.B..#..#..a.',
      '............',
    ],
    spawns: [
      { t: 45, kind: 'W', color: 2, x: 1, y: 3, interval: 2.8 },
      { t: 45, kind: 'R', color: 2, x: 10, y: 4 },
      { t: 90, kind: 'W', color: 3, x: 1, y: 4, interval: 2.8 },
      { t: 90, kind: 'R', color: 3, x: 10, y: 3 },
    ],
  },
];
