// The circuits. s = metres driven along the lap (keeps counting lap after lap), n = metres right of centre.
export const HALF = 9.5;
export const INSIDE = new Set(['tunnel', 'hall', 'glass']); // zones with a roof over them

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Points of a circuit: [x, z, height]. Places along the lap are given as "point 3.5" = halfway between points 3 and 4.
//   zones: what the road runs through. hall = inside a building, tunnel, bridge = on pillars, glass = tube under water,
//          deck = on a ship, roof = on top of buildings
//   leaps: the road ends and goes on further ahead: [point, metres, drop, name, glass wall to smash at 0..1 of the flight]
//   forks: the road splits in two. left / right: a list of points for a road of its own, or nothing to stay near the main line
export const CIRCUITS = [
  {
    id: 'harbor', name: 'Harbor City', rivals: [0.875, 2.3], sky: 'day', coast: -40,
    twists: [[0.5, 2.3, 24, 1.5, 1], [3.95, 5.4, 22, 1], [8.6, 11.2, 26, 1.5, 2], [17.2, 22.6, 30, 2.5]],
    points: [[0, 0, 6], [0, -260, 6], [40, -480, 6], [190, -600, 6], [390, -600, 7], [540, -490, 10], [580, -320, 13], [690, -190, 13], [720, -20, 11], [650, 130, 9], [500, 190, 10], [360, 240, 14], [245, 385, 20], [105, 468, 25], [-60, 474, 20], [-200, 475, 16], [-345, 475, 16], [-480, 455, 11], [-560, 350, 10], [-500, 235, 9], [-340, 200, 8], [-170, 225, 7], [-45, 190, 6]],
    zones: [['hall', 3.12, 3.86], ['tunnel', 9.2, 9.95], ['bridge', 11.4, 'leap 0'], ['deck', 'land 0', 'leap 1'], ['bridge', 'land 1', 21.3]],
    leaps: [{ at: 13.45, metres: 104, drop: 7, name: 'Onto the ship' }, { at: 15.95, metres: 85, drop: 5, name: 'Off the deck' }],
    forks: [{ from: 5.5, to: 8.4, left: { name: 'SKYWAY', via: [[610, -370, 18], [760, -330, 24], [835, -190, 25], [790, -50, 18]], zones: [['bridge', 0.08, 0.92]] }, right: { name: 'OLD TOWN' } }],
  },
  {
    // desert: long fast bends, a jump over the canyon with a steam train below, a ghost town
    id: 'canyon', name: 'Dust Canyon', rivals: [0.875, 2.3], sky: 'desert', coast: -1400,
    twists: [[0.5, 2.9, 32, 2, 3], [4.8, 9.2, 40, 2.5, 3], [10, 11.5, 30, 1, 2], [11.9, 15.2, 24, 1.5], [15.7, 18.7, 32, 1.5, 3]],
    points: [[0, 0, 9], [0, -320, 9], [60, -560, 13], [230, -710, 20], [450, -740, 26], [670, -690, 30], [810, -540, 33], [900, -370, 35], [1060, -290, 34], [1210, -200, 28], [1230, -30, 21], [1110, 90, 16], [930, 110, 13], [770, 40, 12], [620, -60, 13], [460, -60, 13], [350, 60, 11], [240, 200, 10], [80, 190, 9]],
    zones: [['bridge', 3.1, 'leap 0'], ['bridge', 'land 0', 4.75], ['tunnel', 9.35, 9.9]],
    leaps: [{ at: 3.45, metres: 140, drop: 9, name: 'Canyon jump' }],
    forks: [{ from: 11.6, to: 15.5, left: { name: 'GHOST TOWN', via: [[930, 60, 13], [800, -70, 14], [650, -170, 15], [510, -170, 15]] }, right: { name: 'FOSSIL ROAD' } }],
  },
  {
    id: 'coast', name: 'Coast Highway', rivals: [0.875, 2.3], sky: 'sunset', coast: -75,
    twists: [[0.9, 3.2, 30, 2, 2], [3.6, 6.1, 38, 1.5, 3], [13.9, 16.9, 40, 2, 3]],
    points: [[0, 0, 10], [-15, -260, 10], [-10, -520, 14], [70, -760, 16], [250, -860, 20], [430, -780, 28], [520, -610, 36], [545, -430, 40], [560, -250, 26], [650, -90, 18], [800, -20, 14], [850, 130, 12], [740, 260, 12], [560, 250, 14], [400, 300, 14], [240, 330, 11], [80, 230, 10]],
    zones: [['bridge', 6.2, 'leap 0'], ['bridge', 'land 0', 8.7], ['tunnel', 13.1, 13.8]],
    leaps: [{ at: 7.05, metres: 125, drop: 13, name: 'Balloon leap' }],
    forks: [{ from: 0.55, to: 3.5, left: { name: 'UNDER THE SEA', via: [[-60, -270, 5], [-165, -350, -6], [-215, -470, -19], [-200, -600, -21], [-130, -715, -11], [-25, -810, 5], [90, -865, 15]], zones: [['bridge', 0.08, 0.2], ['glass', 0.2, 0.8], ['bridge', 0.8, 0.94]] }, right: { name: 'CLIFF ROAD' } },
      { from: 9.3, to: 12.4, left: { name: 'SEA VIEW' }, right: { name: 'THE MINE', via: [[745, 45, 16], [735, 125, 17], [690, 195, 16]], zones: [['tunnel', 0.25, 0.72]] } }],
  },
  {
    // golden fields in the evening sun: ramps everywhere, two leaps, and a flying saucer that farms the farm
    id: 'farm', name: 'Aura Farm', stunts: true, wild: 0.9, rivals: [0.895, 2.1], sky: 'sunset', coast: -1400,
    twists: [[0.4, 2.2, 26, 1.5, 1], [4.6, 7.5, 34, 1.5, 2], [8.5, 11.4, 30, 1.5, 1], [13.6, 16.6, 34, 2, 2]],
    points: [[0, 0, 8], [0, -280, 8], [50, -520, 10], [200, -650, 14], [400, -665, 20], [590, -570, 24], [650, -380, 24], [600, -200, 20], [690, -50, 16], [860, 0, 14], [980, 120, 12], [940, 290, 10], [780, 365, 10], [590, 330, 12], [430, 250, 16], [270, 290, 18], [130, 330, 14], [25, 220, 9]],
    zones: [],
    leaps: [{ at: 3.3, metres: 118, drop: 6, name: 'Over the barn' }, { at: 12.25, metres: 112, drop: 5, name: 'Beam me up' }],
    forks: [],
  },
  {
    // a classic race track between woods and hills. Only Formula cars, no ramps: pure speed
    id: 'gpark', name: 'Grand Park GP', wild: 1.3, rivals: [0.83, 1.8], sky: 'day', coast: -1400, formula: true,
    points: [[0, 0, 8], [0, -220, 8], [0, -420, 9], [50, -530, 11], [170, -560, 14], [250, -470, 13], [340, -400, 12], [440, -460, 15], [490, -590, 19], [600, -690, 23], [750, -680, 24], [820, -560, 21], [750, -450, 17], [625, -400, 14], [590, -300, 12], [680, -215, 10], [820, -230, 10], [930, -150, 10], [900, -20, 9], [780, 30, 8], [660, -30, 8], [540, -95, 8], [420, -60, 9], [350, 45, 10], [410, 160, 11], [360, 280, 10], [230, 300, 8], [150, 225, 8], [60, 270, 8], [5, 170, 8]],
    twists: [[5.4, 8.6, 20, 1.5, 2], [18.9, 22.4, 26, 2]],
    zones: [], leaps: [], forks: [],
  },
  {
    id: 'downtown', name: 'Downtown Rush', rivals: [0.84, 1.8], sky: 'dusk', coast: -45,
    twists: [[0.5, 2.2, 28, 1.5], [13.8, 17.5, 42, 2.5], [18.2, 21, 24, 1.5], [21.6, 24.8, 34, 2]],
    points: [[0, 0, 5], [0, -260, 5], [40, -430, 7], [170, -540, 12], [330, -510, 18], [390, -370, 24], [320, -240, 30], [180, -230, 36], [95, -350, 42], [130, -560, 49], [260, -680, 54], [440, -700, 56], [600, -700, 52], [745, -700, 48], [900, -690, 36], [1050, -610, 26], [1090, -440, 19], [1010, -290, 14], [850, -210, 10], [720, -90, 8], [690, 80, 7], [560, 200, 7], [360, 220, 6], [190, 270, 6], [50, 210, 5]],
    zones: [['bridge', 2.5, 9.1], ['roof', 9.1, 'leap 0'], ['hall', 'land 0', 'leap 1'], ['roof', 'land 1', 13.7], ['bridge', 13.7, 17.4]],
    leaps: [{ at: 11.15, metres: 110, drop: 3, name: 'Through the tower', glass: 1 }, { at: 12.6, metres: 95, drop: 6, name: 'Past the helicopter', glass: 0.02 }],
    forks: [{ from: 17.7, to: 21.4, right: { name: 'THE MALL', via: [[770, -205, 11], [620, -190, 9], [500, -100, 8], [430, 40, 8], [370, 140, 7]], zones: [['hall', 0.26, 0.42]] }, left: { name: 'MARKET ST' } }],
  },
  {
    // a road above the clouds: nothing below, whales in the air, an airliner beside you
    id: 'cloud', name: 'Cloud Nine', stunts: true, wild: 0.8, rivals: [0.91, 1.95], sky: 'day', coast: 2600,
    twists: [[0.6, 2.8, 34, 1.5, 4], [5.6, 8.6, 40, 2, 5], [12.6, 15.4, 30, 1.5, 3]],
    points: [[0, 0, 56], [0, -300, 56], [70, -540, 62], [240, -680, 70], [460, -705, 78], [690, -660, 80], [850, -520, 74], [890, -320, 66], [820, -130, 62], [900, 50, 58], [860, 240, 54], [710, 335, 52], [500, 340, 54], [320, 290, 58], [160, 320, 60], [30, 220, 57]],
    zones: [['bridge', 0, 'leap 0'], ['bridge', 'land 0', 'leap 1'], ['bridge', 'land 1', 15.98]],
    leaps: [{ at: 4.2, metres: 134, drop: 11, name: 'Whale watching' }, { at: 11.25, metres: 116, drop: 7, name: 'Mile high club' }],
    forks: [],
  },
  {
    // a city in the monsoon where a monster and a robot fight, and the road jumps between them
    id: 'monsoon', name: 'Monsoon City', rivals: [0.86, 2.0], sky: 'storm', coast: -45,
    twists: [[0.5, 2.4, 34, 1.5], [11.7, 18.4, 54, 3.5], [18.9, 22.1, 34, 2], [22.6, 24.8, 30, 1.5]],
    points: [[0, 0, 6], [0, -300, 6], [50, -490, 8], [200, -590, 14], [390, -570, 20], [490, -430, 26], [470, -270, 31], [350, -160, 35], [330, -20, 38], [440, 70, 40], [600, 80, 40], [770, 80, 38], [910, 10, 32], [960, -140, 26], [1040, -270, 20], [1190, -260, 14], [1260, -120, 10], [1210, 40, 9], [1160, 200, 8], [1020, 300, 8], [830, 300, 8], [640, 260, 7], [450, 260, 7], [270, 320, 6], [90, 250, 6]],
    zones: [['bridge', 2.6, 8.2], ['roof', 8.2, 'leap 0'], ['roof', 'land 0', 11.6], ['bridge', 11.6, 14.6]],
    leaps: [{ at: 9.75, metres: 125, drop: 6, name: 'Between the giants' }],
    forks: [{ from: 18.6, to: 22.4, left: { name: 'BAZAAR ROAD' }, right: { name: 'THE METRO', via: [[1000, 380, 6], [850, 430, 3], [680, 420, 3], [540, 350, 5]], zones: [['tunnel', 0.24, 0.76]] } }],
  },
  {
    // a mountain pass at night: climbs, drops, an old mine and a broken bridge
    id: 'touge', name: 'Midnight Touge', wild: 0.72, rivals: [0.835, 1.83], sky: 'night', coast: -130,
    twists: [[0.4, 2.1, 38, 1.5, 3], [3, 9.3, 40, 3, 3], [9.8, 13, -30, 2, 2], [15.7, 21.5, 72, 2.5, 5], [21.8, 25.9, 60, 1.5, 3]],
    points: [[0, 0, 22], [-10, -240, 26], [60, -420, 32], [220, -470, 40], [330, -380, 48], [320, -250, 54], [210, -150, 52], [220, -20, 44], [340, 30, 38], [460, -60, 36], [510, -230, 38], [530, -420, 44], [650, -520, 50], [790, -450, 54], [812, -290, 46], [800, -110, 32], [835, 55, 26], [860, 210, 24], [740, 310, 24], [600, 230, 28], [480, 160, 30], [360, 240, 28], [320, 380, 25], [190, 430, 22], [60, 340, 20], [15, 170, 20]],
    zones: [['tunnel', 2.2, 2.95], ['bridge', 13.6, 'leap 0'], ['bridge', 'land 0', 15.6]],
    leaps: [{ at: 14.3, metres: 95, drop: 9, name: 'Broken bridge' }],
    forks: [{ from: 9.5, to: 13.25, left: { name: 'THE PASS' }, right: { name: 'OLD MINE', via: [[545, -270, 37], [585, -365, 38], [650, -415, 41], [725, -410, 46]], zones: [['tunnel', 0.2, 0.8]] } }],
  },
  {
    // a container port at night: one corner runs into the next, so you never stop sliding
    id: 'dock', name: 'Drift Docks', wild: 0.8, rivals: [0.85, 1.9], sky: 'night', coast: -40,
    twists: [[4.2, 6.8, 20, 1.5], [8.3, 11, 24, 1.5], [12.2, 15.6, 22, 2]],
    points: [[0, 0, 5], [0, -240, 5], [60, -400, 5], [210, -455, 6], [335, -360, 7], [325, -210, 8], [420, -105, 8], [560, -150, 7], [640, -290, 6], [780, -365, 6], [900, -260, 6], [895, -90, 6], [780, 20, 6], [640, 75, 6], [600, 205, 6], [470, 290, 6], [320, 250, 6], [225, 145, 6], [110, 170, 6], [25, 130, 5]],
    zones: [], leaps: [], forks: [],
  },
  {
    // between the walls of the city at night, along the marina. Tight corners, a tunnel, no room for mistakes
    id: 'gnight', name: 'Marina Night GP', wild: 2.4, rivals: [0.825, 2.0], sky: 'night', coast: -52, formula: true,
    points: [[0, 0, 5], [0, -230, 5], [0, -440, 5], [70, -520, 6], [220, -520, 9], [300, -590, 11], [300, -720, 13], [380, -800, 14], [540, -800, 14], [620, -720, 13], [620, -600, 12], [690, -520, 11], [840, -520, 10], [920, -440, 9], [920, -290, 8], [840, -200, 7], [700, -200, 6], [610, -130, 6], [610, 10, 5], [530, 90, 5], [410, 90, 5], [335, 10, 5], [335, -130, 5], [265, -210, 5], [170, -150, 5], [170, 20, 5], [190, 160, 5], [110, 250, 5], [15, 180, 5]],
    twists: [[11.6, 14.6, -26, 2], [17.3, 18.4, 14, 1]],
    zones: [['tunnel', 7.2, 8.1]], leaps: [], forks: [],
  },
  {
    // snow and northern lights: a climb through the ice, a castle and a frozen gap
    id: 'frost', name: 'Frostbite Pass', wild: 0.72, rivals: [0.86, 2.0], sky: 'polar', coast: -130,
    twists: [[0.4, 3.1, 58, 2, 4], [4, 9.3, 46, 2.5, 4], [9.8, 13, 34, 2, 2], [13.4, 17.2, 34, 2, 4], [20.4, 24.9, 74, 2, 5]],
    points: [[0, 0, 30], [10, -250, 34], [0, -460, 40], [100, -620, 48], [270, -670, 56], [400, -580, 62], [400, -430, 66], [480, -300, 66], [630, -290, 60], [720, -400, 56], [760, -550, 58], [890, -640, 62], [1040, -590, 60], [1090, -440, 50], [1020, -300, 42], [1020, -140, 36], [1090, 10, 32], [1050, 160, 30], [920, 240, 32], [760, 240, 32], [600, 210, 30], [450, 150, 30], [320, 220, 30], [190, 300, 29], [50, 210, 29]],
    zones: [['tunnel', 3.2, 3.95], ['bridge', 17.9, 'leap 0'], ['bridge', 'land 0', 20.2]],
    leaps: [{ at: 18.35, metres: 118, drop: 10, name: 'Frozen gap' }],
    forks: [{ from: 9.45, to: 13.2, left: { name: 'WHITE RIDGE' }, right: { name: 'ICE CAVE', via: [[806, -528, 55], [900, -572, 55], [1000, -520, 54]], zones: [['tunnel', 0.2, 0.8]] } }],
  },
  {
    // an island on fire: around the volcano, over a river of lava, or under it in a glass tube
    id: 'inferno', name: 'Inferno Island', wild: 0.85, rivals: [0.855, 1.95], sky: 'ember', coast: -75,
    twists: [[0.9, 3.3, 46, 2.5, 3], [3.7, 7, 84, 2.5, 6], [9.2, 11.2, 44, 1.5, 4], [12, 16.9, 84, 3, 6]],
    points: [[0, 0, 10], [-15, -270, 10], [0, -530, 14], [100, -740, 20], [300, -840, 28], [530, -820, 36], [710, -720, 42], [820, -560, 46], [870, -370, 46], [850, -180, 40], [930, -40, 32], [910, 130, 26], [770, 220, 22], [610, 180, 20], [460, 220, 17], [310, 320, 14], [120, 230, 11]],
    zones: [['bridge', 7.1, 'leap 0'], ['bridge', 'land 0', 9.1], ['tunnel', 11.35, 11.95]],
    leaps: [{ at: 7.45, metres: 128, drop: 11, name: 'Lava river' }],
    forks: [{ from: 0.55, to: 3.55, left: { name: 'UNDER THE LAVA', via: [[-60, -275, 5], [-165, -355, -6], [-215, -475, -19], [-200, -605, -21], [-130, -720, -11], [-20, -805, 5], [95, -858, 16]], zones: [['bridge', 0.08, 0.2], ['glass', 0.2, 0.8], ['bridge', 0.8, 0.94]] }, right: { name: 'BLACK BEACH' } }],
  },
];

// How a ramp is shaped. t = 0..1 along it, u = -1..1 across it (left to right). Gives the height in metres.
//   jump   = straight kicker     barrel = one side higher: a barrel roll
//   mega   = wide and tall       bank   = curls up the outside of a corner like a wave: a corkscrew around the bend
const SHAPES = {
  jump: { w: 2.6, len: 9, power: 1, height: (t) => 1.5 * t ** 1.4 },
  barrel: { w: 2.6, len: 9, power: 1, height: (t, u) => 1.5 * t ** 1.4 - 0.62 * u * t ** 1.4 },
  mega: { w: 3.7, len: 14, power: 1.22, height: (t) => 2.5 * t ** 1.5 },
  bank: { w: 2.4, len: 34, power: 0.72, height: (t, u, side) => { const k = Math.min(1, t / 0.7), x = (u * side + 1) / 2; return 3 * k * k * (3 - 2 * k) * Math.max(0, x) ** 1.7; } },
};

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// a smooth line through points of [x, z, y]
function spline(points, closed, perPiece = 60) {
  const out = [], n = points.length, get = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    if (!closed && i === 0) p[0] = p[1].map((v, d) => 2 * v - p[2][d]);
    if (!closed && i === n - 2) p[3] = p[2].map((v, d) => 2 * v - p[1][d]);
    const t = [0];
    for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.sqrt(Math.max(0.01, Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]))));
    for (let j = 0; j < perPiece; j++) {
      const u = t[1] + ((t[2] - t[1]) * j) / perPiece;
      const mix = (a, b, ta, tb) => [0, 1, 2].map((d) => (a[d] * (tb - u) + b[d] * (u - ta)) / (tb - ta));
      const a1 = mix(p[0], p[1], t[0], t[1]), a2 = mix(p[1], p[2], t[1], t[2]), a3 = mix(p[2], p[3], t[2], t[3]);
      const b1 = mix(a1, a2, t[0], t[2]), b2 = mix(a2, a3, t[1], t[3]);
      out.push(mix(b1, b2, t[1], t[2]));
    }
  }
  if (!closed) out.push([...points[n - 1]]);
  return out;
}

// Bends drawn into a stretch of road: [from point, to point, metres to the side, how many times left and right, metres up and down].
// More sideways room makes hairpins, short waves make chicanes, height makes blind crests.
function twist(raw, twists) {
  const m = raw.length, out = raw.map((p) => [...p]), ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  for (const [a, b, side, waves, up = 0] of twists) {
    const from = Math.round(a * 60), to = Math.round(b * 60), far = [0];
    for (let i = from + 1; i <= to; i++) far.push(far.at(-1) + Math.hypot(raw[i % m][0] - raw[(i - 1) % m][0], raw[i % m][1] - raw[(i - 1) % m][1]));
    for (let i = from; i <= to; i++) {
      const t = far[i - from] / far.at(-1), p = raw[((i - 8) % m + m) % m], q = raw[(i + 8) % m], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, w = ease(Math.min(t, 1 - t) * Math.max(3, waves * 1.9)), n = side * Math.sin(t * waves * 2 * Math.PI) * w;
      out[i % m][0] += (-(q[1] - p[1]) / l) * n;
      out[i % m][1] += ((q[0] - p[0]) / l) * n;
      out[i % m][2] += up * w * Math.sin(t * waves * 2 * Math.PI + 1.2);
    }
  }
  // nothing tighter than a hairpin a car can still drive
  for (let round = 0; round < 260 && twists.length; round++) {
    const was = out.map((p) => [...p]), dir = (i, j) => Math.atan2(was[j % m][0] - was[i % m][0], -(was[j % m][1] - was[i % m][1]));
    let tight = false;
    for (let i = 0; i < m; i++) {
      const p = was[(i - 5 + m) % m], q = was[(i + 5) % m], l = (Math.hypot(was[i][0] - p[0], was[i][1] - p[1]) + Math.hypot(q[0] - was[i][0], q[1] - was[i][1])) / 2;
      if (Math.abs(wrapAngle(dir(i, i + 5) - dir(i - 5 + m, i))) / l < 1 / 40) continue;
      tight = true;
      for (let k = -8; k <= 8; k++) { const j = (i + k + m) % m, a = was[(j - 1 + m) % m], b = was[(j + 1) % m]; for (const d of [0, 1]) out[j][d] += 0.4 * ((a[d] + b[d]) / 2 - out[j][d]); }
    }
    if (!tight) break;
  }
  return out;
}

// One road, cut into equal steps of about 4 m. from / span: which part of the lap it stands for (a side road may be longer
// or shorter than the main road beside it; "rate" = metres of lap per metre driven).
function makeRoad(raw, closed, from, span) {
  const m = raw.length, pieces = closed ? m : m - 1, far = [0];
  for (let i = 1; i <= pieces; i++) far.push(far[i - 1] + Math.hypot(raw[i % m][0] - raw[i - 1][0], raw[i % m][1] - raw[i - 1][1]));
  const metres = far[pieces], count = Math.round(metres / 4), step = metres / count, total = closed ? count : count + 1;
  const xs = [], zs = [], ys = [];
  for (let i = 0, k = 0; i < total; i++) {
    const d = Math.min(i * step, metres - 1e-6);
    while (far[k + 1] <= d) k++;
    const t = (d - far[k]) / (far[k + 1] - far[k] || 1), a = raw[k], b = raw[(k + 1) % m];
    for (const [list, c] of [[xs, 0], [zs, 1], [ys, 2]]) list.push(a[c] + (b[c] - a[c]) * t);
  }
  const wrap = closed ? (i) => ((i % total) + total) % total : (i) => Math.max(0, Math.min(total - 1, i));
  const direction = xs.map((_, i) => Math.atan2(xs[wrap(i + 1)] - xs[wrap(i - 1)], -(zs[wrap(i + 1)] - zs[wrap(i - 1)])));
  const bend = direction.map((_, i) => wrapAngle(direction[wrap(i + 1)] - direction[wrap(i - 1)]) / ((wrap(i + 1) - wrap(i - 1) || 2) === 1 ? step : 2 * step));
  const curves = bend.map((_, i) => { let sum = 0; for (let k = -5; k <= 5; k++) sum += bend[wrap(i + k)]; return sum / 11; });
  const road = {
    metres, step, count, from, span: span || metres, xs, ys, zs, far, raw,
    rate: (span || metres) / metres,
    at(s) {
      let u = ((s - from) / road.span) * count;
      if (closed) u = ((u % count) + count) % count; else u = Math.max(0, Math.min(count - 1e-6, u));
      const i = Math.floor(u), j = wrap(i + 1), t = u - i, h = wrap(i - 1), q = wrap(j + 1);
      return {
        x: xs[i] + (xs[j] - xs[i]) * t, y: ys[i] + (ys[j] - ys[i]) * t, z: zs[i] + (zs[j] - zs[i]) * t,
        heading: direction[i] + wrapAngle(direction[j] - direction[i]) * t,
        curve: curves[i] + (curves[j] - curves[i]) * t,
        slope: ((ys[j] - ys[h]) * (1 - t) + (ys[q] - ys[i]) * t) / (2 * step),
        rate: road.rate, boost: road.boost || 1,
      };
    },
  };
  return road;
}

export const LANE = HALF / 2; // where a car stands on its own road just after a fork, seen from the middle of the main road

// Every map has three versions. Easy straightens the bends, Hard makes them wider, adds more of them and leaves less nitro on the road.
//   wild (of a circuit) = how much of the Hard version it can take. bend = how far the twists swing out, more = extra swings, up = hills, nitro = metres between bottles, pace / brave = the rivals
export const LEVELS = [
  { name: 'Easy', bend: 0.35, more: 0, up: 0.6, nitro: 110, pace: -0.065, brave: -0.1, pay: 0.8 },
  { name: 'Medium', bend: 1, more: 0, up: 1, nitro: 150, pace: -0.025, brave: 0, pay: 1 },
  { name: 'Hard', bend: 1.3, more: 0.5, up: 1.3, nitro: 210, pace: 0, brave: 0.12, pay: 1.35 },
  { name: 'Insane', bend: 1.42, more: 1, up: 1.45, nitro: 290, pace: 0.025, brave: 0.24, pay: 1.8 },
];

// The light and the weather can be changed as well. '' = what the map is known for
export const WEATHER = { '': 'Map default', day: 'Day', sunset: 'Sunset', dusk: 'Evening', night: 'Night', storm: 'Rain storm' };
export function createTrack(id, hard = 1, sky = '') {
  const grade = LEVELS[hard];
  const circuit = CIRCUITS.find((c) => c.id === id) || CIRCUITS[0];
  const main = makeRoad(twist(spline(circuit.points, true), (circuit.twists || []).map(([a, b, side, waves, up = 0]) => [a, b, side * grade.bend * (hard > 1 ? circuit.wild || 1 : 1), waves + grade.more, up * grade.up * (hard > 1 ? Math.min(1, circuit.wild || 1) : 1)])), true, 0), length = main.metres, roads = [main];
  const track = { ...circuit, sky: sky || circuit.sky, weather: sky, hard, key: `${circuit.id}${hard}${sky}`, length, step: main.step, roads };
  const lapOf = (s) => ((s % length) + length) % length;
  const ofPoint = (p) => main.far[Math.round((p % circuit.points.length) * 60)]; // "point 3.5" -> metres along the lap
  track.ahead = (s, to) => (((to - s) % length) + length) % length; // metres from s forward to a point on the lap
  track.lap = lapOf;

  // ---------- forks ----------
  track.forks = circuit.forks.map((f) => {
    const fork = { from: ofPoint(f.from), to: ofPoint(f.to), routes: [] }, span = fork.to - fork.from;
    const beside = (s, n) => { const p = main.at(s); return [p.x + Math.cos(p.heading) * n, p.z + Math.sin(p.heading) * n, p.y]; };
    for (const [side, plan] of [[-1, f.left], [1, f.right]]) {
      const n = side * LANE, points = [beside(fork.from, n), beside(fork.from + 26, n)];
      if (plan.via) points.push(...plan.via);
      else for (let s = fork.from + 60; s < fork.to - 50; s += 34) { const w = Math.min(1, (s - fork.from - 40) / 110, (fork.to - s - 40) / 110); points.push(beside(s, n * (1 - 0.8 * Math.max(0, w)))); }
      points.push(beside(fork.to - 26, n), beside(fork.to, n));
      // leave the main road and join it again gently: the drawn line takes over little by little
      const first = makeRoad(spline(points, false, 40), false, 0), line = first.xs.map((x, i) => [x, first.zs[i], first.ys[i]]), pin = 3, blend = plan.via ? 150 : 1;
      line.forEach((p, i) => { const d = i * first.step; for (const [far, s] of [[d, fork.from + d], [first.metres - d, fork.to - first.metres + d]]) if (far < blend) { const t = far / blend, w = t * t * (3 - 2 * t), q = beside(s, n); for (let c = 0; c < 3; c++) p[c] = q[c] + (p[c] - q[c]) * w; } });
      for (let k = 0; k < 24; k++) { const was = line.map((p) => [...p]); for (let i = pin; i < line.length - pin; i++) for (let d = 0; d < 3; d++) line[i][d] += 0.5 * ((was[i - 1][d] + was[i + 1][d]) / 2 - was[i][d]); }
      const road = makeRoad(line, false, fork.from, span);
      Object.assign(road, { side, id: roads.length, fork, zones: (plan.zones || []).map(([kind, a, b]) => ({ kind, from: fork.from + a * span, to: fork.from + b * span, route: roads.length })) });
      roads.push(road);
      fork.routes.push(road.id);
    }
    // the longer road is the faster one, so both choices are worth it
    const mean = fork.routes.reduce((sum, id) => sum + roads[id].metres / 2, 0);
    for (const id of fork.routes) { roads[id].boost = Math.max(0.94, Math.min(1.25, roads[id].metres / mean)); roads[id].label = (roads[id].side < 0 ? f.left : f.right).name; }
    return fork;
  });
  track.forkAt = (s) => { const lap = lapOf(s); return track.forks.find((f) => lap >= f.from && lap < f.to) || null; };
  // the road a car on this route is really on at s: outside its own fork that is the main road again
  const roadAt = (s, route) => { if (!route || !roads[route]) return main; const road = roads[route], lap = lapOf(s); return lap >= road.fork.from && lap <= road.fork.to ? road : main; };
  track.at = (s, route = 0) => { const road = roadAt(s, route); return road.at(road === main ? s : lapOf(s)); };
  track.place = (s, n, up = 0, out = {}, route = 0) => {
    const p = track.at(s, route);
    out.x = p.x + Math.cos(p.heading) * n;
    out.y = p.y + up;
    out.z = p.z + Math.sin(p.heading) * n;
    return out;
  };
  // half the width of the road: narrow right at a fork, wider further on
  track.half = (s, route = 0) => {
    const road = roadAt(s, route);
    if (road === main) return HALF;
    const lap = lapOf(s), near = Math.min(lap - road.fork.from, road.fork.to - lap) / road.rate;
    return LANE + 2.4 * Math.max(0, Math.min(1, (near - 24) / 60));
  };
  // Puts a car on the right road after it moved, and gives back how far its n changed.
  track.settle = (r) => {
    const fork = track.forkAt(r.s), was = r.n;
    if (r.route && !(fork && fork.routes.includes(r.route))) { r.n += roads[r.route].side * LANE; r.route = 0; }
    if (fork && !r.route) { r.route = fork.routes[r.n < 0 ? 0 : 1]; r.n -= roads[r.route].side * LANE; }
    return r.n - was;
  };

  // ---------- leaps: a kicker, a gap, and the road goes on lower down ----------
  track.leaps = circuit.leaps.map((l) => {
    const from = ofPoint(l.at), i0 = Math.round(from / main.step), i1 = i0 + Math.round(l.metres / main.step), n = main.count, ys = main.ys, lip = ys[i0 % n] + 1.6, land = lip - l.drop;
    for (let k = 1; k <= 5; k++) ys[(i0 - k + n) % n] += 1.6 * (1 - k / 6) ** 2;
    for (let i = i0; i <= i1; i++) ys[i % n] = lip + (land - lip) * ((i - i0) / (i1 - i0));
    // ease from the landing back to the drawn height
    const off = land - ys[(i1 + 1) % n];
    for (let k = 1; k <= 22; k++) { const t = 1 - k / 23; ys[(i1 + k) % n] += off * t * t * (3 - 2 * t); }
    return { ...l, from: i0 * main.step, to: i1 * main.step, lip, land };
  });
  track.gap = (s, route = 0) => { if (route) return null; const lap = lapOf(s); return track.leaps.find((l) => lap >= l.from && lap < l.to) || null; };
  track.panes = track.leaps.filter((l) => l.glass !== undefined).map((l) => ({ s: l.from + (l.to - l.from) * l.glass, broken: 0 }));

  // ---------- what the road runs through ----------
  // 'leap 0' = where the first leap begins, 'land 0' = where it ends
  const spot = (p) => { const m = /^(leap|land) (\d)/.exec(p); return m ? track.leaps[m[2]][m[1] === 'leap' ? 'from' : 'to'] : ofPoint(p); };
  track.zones = [...circuit.zones.map(([kind, a, b]) => ({ kind, from: spot(a), to: spot(b), route: 0 })), ...roads.slice(1).flatMap((r) => r.zones)];
  track.zone = (s, route = 0) => { const lap = lapOf(s), r = roadAt(s, route) === main ? 0 : route; return track.zones.find((z) => z.route === r && lap >= z.from && lap < z.to)?.kind || 'road'; };

  // ---------- ramps ----------
  track.ramps = [];
  const wrapTo = (a, b) => Math.min(track.ahead(a, b), track.ahead(b, a));
  const add = (kind, s, n, side = 0) => { const { w, len, power } = SHAPES[kind]; track.ramps.push({ kind, s, n, w, len, power, side, barrel: kind === 'barrel' }); };
  // straight ones: on the calmest pieces of road, spread around the lap, each spot different from the one before
  // nothing on a fork, a leap or right before one
  const busy = (s, before = 40, after = 170) => track.forks.some((f) => track.ahead(s - before, f.from) < before + after || (lapOf(s) > f.from && lapOf(s) < f.to + 30)) || track.leaps.some((l) => track.ahead(s, l.from) < 230 || track.ahead(l.from, s) < l.to - l.from + 110);
  const wobble = (s) => { let worst = 0; for (let d = -90; d <= 170; d += 10) worst = Math.max(worst, Math.abs(track.at(s + d).curve)); return worst; };
  const spots = [];
  for (let s = 160; s < length - 160; s += 20) if (!busy(s)) spots.push({ s, w: wobble(s) });
  spots.sort((a, b) => a.w - b.w);
  const chosen = [];
  if (!circuit.formula) for (const spot of spots) if (chosen.length < (circuit.stunts ? 8 : 4) && spot.w < (circuit.stunts ? 0.0105 + hard * 0.002 : 0.0085) && chosen.every((r) => wrapTo(r.s, spot.s) > (circuit.stunts ? 230 : length / 8))) chosen.push(spot);
  chosen.sort((a, b) => a.s - b.s).forEach(({ s }, i) => {
    const pick = (i + circuit.name.length) % 4;
    if (pick === 0) { add('jump', s, -5.4); add('barrel', s, 5.4); }        // choose your trick
    else if (pick === 1) add('mega', s, 0);
    else if (pick === 2) add('barrel', s, -4.8);
    else { add('jump', s, 4.6); add('barrel', s + 90, 0); }                 // one after the other
  });
  // curved ones: up the outside edge of the sharpest corners
  const corners = [];
  for (let s = 0; s < length; s += 8) { const c = Math.abs(track.at(s).curve); if (c > 0.0082 && c >= Math.abs(track.at(s - 8).curve) && c > Math.abs(track.at(s + 8).curve)) corners.push({ s, c }); }
  corners.sort((a, b) => b.c - a.c);
  let banks = 0;
  if (!circuit.formula) for (const corner of corners) {
    const s = track.ahead(0, corner.s - 24), side = -Math.sign(track.at(corner.s).curve);
    if (banks >= Math.round(length / (circuit.stunts ? 480 : 850)) || s > length - 120 || s < 60) continue;
    if (track.ramps.some((r) => track.ahead(r.s, s) < 170 || track.ahead(s, r.s) < 130)) continue;
    if (busy(s, 20, 60) || (!circuit.stunts && (track.zone(s) !== 'road' || track.zone(s + 50) !== 'road'))) continue;
    add('bank', s, side * (HALF - 2.5), side);
    banks++;
  }
  // Is there a ramp under this spot? Gives its height, and how it tilts the car.
  track.surface = (s, n, route = 0) => {
    if (route) return null;
    for (const r of track.ramps) {
      const d = track.ahead(r.s, s), u = (n - r.n) / (r.w + 0.3);
      if (d > r.len || Math.abs(u) > 1) continue;
      const f = SHAPES[r.kind].height, t = d / r.len, v = Math.max(-1, Math.min(1, (n - r.n) / r.w)), h = f(t, v, r.side);
      return { ramp: r, h, pitch: Math.atan((f(Math.min(1, t + 0.02), v, r.side) - f(Math.max(0, t - 0.02), v, r.side)) / (0.04 * r.len)), roll: -Math.atan((f(t, Math.min(1, v + 0.1), r.side) - f(t, Math.max(-1, v - 0.1), r.side)) / (0.2 * r.w)) };
    }
    return null;
  };
  track.rampHeight = (r, t, u) => SHAPES[r.kind].height(t, u, r.side);

  // ---------- nitro bottles: on the road, and hanging in the air where a jump takes you ----------
  const next = random(circuit.points.length * 71);
  track.bottles = [];
  for (let s = 130; s < length - 60; s += grade.nitro + next() * 90) {
    const fork = track.forkAt(s), lane = [-5.5, 0, 5.5][Math.floor(next() * 3)];
    if (fork) { for (const route of fork.routes) if (track.half(s, route) > 6) track.bottles.push({ s, n: Math.sign(lane) * 3, h: 0, route }); continue; }
    if (track.gap(s) || track.gap(s + 14)) continue;
    for (const at of next() < 0.35 ? [s, s + 14] : [s]) if (!track.ramps.some((r) => track.ahead(r.s - 6, at) < r.len + 12)) track.bottles.push({ s: at, n: lane, h: 0, route: 0 });
  }
  for (const r of track.ramps) if (r.kind !== 'bank') track.bottles.push({ s: track.ahead(0, r.s + r.len + (r.kind === 'mega' ? 70 : 52)), n: r.n, h: r.kind === 'mega' ? 8 : 4.6, route: 0, ramp: r });
  // three behind each other along the flight of every leap
  for (const l of track.leaps) for (const u of [0.3, 0.54, 0.78]) track.bottles.push({ s: l.from + (l.to - l.from) * u, n: 0, h: 3, route: 0, leap: l, u });
  // They hang exactly where a car of this speed flies, and drift over to its side, so a clean jump always collects them.
  track.hang = (r, dt) => {
    for (const b of track.bottles) {
      if (!b.leap && !b.ramp) continue;
      const far = track.ahead(r.s, b.s);
      if (far > 420) continue;
      if (b.leap) {
        const v = Math.max(62, r.leap === b.leap ? r.speed : r.speed * 1.02), time = (b.leap.to - b.leap.from + 16) / v, k = Math.min(1, (b.u * (b.leap.to - b.leap.from)) / (v * time));
        b.h += (0.55 + 8.5 * time * time * k * (1 - k) - b.h) * Math.min(1, dt * 5);
        if (far < 260) b.n += (Math.max(-5.5, Math.min(5.5, r.n)) - b.n) * Math.min(1, dt * 3.5);
      } else {
        const v = Math.max(40, r.speed), t = (track.ahead(b.ramp.s, b.s) - b.ramp.len) / v, up = Math.max(6, Math.min(14, v * 0.15)) * b.ramp.power;
        b.h += (Math.max(1.6, (b.ramp.kind === 'mega' ? 2.5 : 1.5) + up * t - 8.5 * t * t) - b.h) * Math.min(1, dt * 5);
      }
    }
  };
  return track;
}
