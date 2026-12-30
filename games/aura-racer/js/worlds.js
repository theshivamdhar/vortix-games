// What every map looks like: its sky, its ground, its plants and its weather.
// Skies are bright (HDR) photos stored as two small pictures: the colours, and how much brighter each spot really is.
// k and G undo the packing, direction = where the sun stands in the photo, tint = a colour laid over the photo.
export const SKIES = {
  // night = how much the lamps and windows glow, wet = how much the road mirrors them, near / far = where the haze begins and ends
  day: { file: 'sky_day', k: 0.41558, G: 4.4881, direction: [0.7566, 0.35, 0.6486], fog: 0xb9cbdc, sun: 0xffe2b8, power: 4.6, sky: 1, light: 1.3, exposure: 0.72, night: 0, wet: 0 },
  sunset: { file: 'sky_sunset', k: 0.44755, G: 11.9694, direction: [0.8098, 0.35, 0.5853], fog: 0xd09a78, sun: 0xffa45e, power: 5, sky: 0.9, light: 1.1, exposure: 0.78, night: 0.35, wet: 0 },
  dusk: { file: 'sky_dusk', k: 0.25, G: 1.3663, direction: [0.7638, 0.35, 0.619], fog: 0x6f5878, sun: 0xff9a86, power: 0.9, sky: 0.62, light: 0.72, exposure: 0.8, night: 1, wet: 1 },
  night: { file: 'sky_night', cap: 2.6, k: 1.47977, G: 16.4602, direction: [0.7783, 0.35, 0.5553], fog: 0x1c2c4c, sun: 0xa8c4ff, power: 2.2, sky: 0.8, light: 1.15, exposure: 0.95, night: 1, wet: 1 },
  desert: { file: 'sky_desert', cap: 40, k: 1.36898, G: 17.6819, direction: [0.6107, 0.6555, 0.4443], tint: [1.25, 1.05, 0.88], fog: 0xe3b98e, sun: 0xffe6bd, power: 5, sky: 0.8, light: 1, exposure: 0.74, night: 0, wet: 0, near: 160, far: 1700 },
  storm: { file: 'sky_storm', k: 0.4507, G: 1.5917, direction: [0.8011, 0.394, 0.4506], tint: [0.2, 0.27, 0.42], fog: 0x26344b, sun: 0xa9c0e6, power: 0.7, sky: 0.8, light: 0.95, exposure: 0.95, night: 1, wet: 1, near: 60, far: 1050 },
  polar: { file: 'sky_night', cap: 2.6, k: 1.47977, G: 16.4602, direction: [0.7783, 0.35, 0.5553], tint: [0.75, 0.95, 1.1], fog: 0x1d3a55, sun: 0xc3e0ff, power: 2.7, sky: 0.8, light: 1.2, exposure: 0.95, night: 1, wet: 1, near: 90, far: 1500 },
  ember: { file: 'sky_storm', k: 0.4507, G: 1.5917, direction: [0.8011, 0.394, 0.4506], tint: [0.4, 0.17, 0.11], fog: 0x3b1a10, sun: 0xffb482, power: 1.9, sky: 0.62, light: 1.5, exposure: 0.95, night: 1, wet: 1, near: 80, far: 1500 },
};

// skin = which material takes the place of another one, floor = the wide land, sea = water, ice or lava, peaks = colours of the far mountains,
// wood = what grows: [name, least and most metres, how often], heroes = buildings: [name, metres high, metres wide],
// calm = a stretch without rocks and trees: [from point, to point, side]
const TREES = { palm: [['palm', 9, 12.5, 1]], linden: [['linden', 6.5, 9, 1]] };
export const LOOK = {
  harbor: { towers: 0.75, tall: 1, trees: 26, grass: false, lawn: true, cliffs: false, heroes: [['hotel', 34, 30], ['glass', 150, 40], ['shops', 20, 20], ['glassoffice', 48, 34], ['office', 120, 52], ['gas', 8, 26]] },
  coast: { towers: 0.16, tall: 0.45, trees: 11, grass: true, cliffs: true, dive: 0x0b4a5e, heroes: [['hotel', 30, 28], ['gas', 8, 26], ['shops', 18, 18]] },
  downtown: { towers: 0.96, dense: 380, tall: 1.7, trees: 34, grass: false, cliffs: false, beams: true, maybe: 'rain', heroes: [['deco', 190, 40], ['office', 130, 52], ['glass', 210, 54], ['glassoffice', 56, 40], ['shops', 20, 20], ['tvtower', 230, 84], ['hotel', 38, 32]] },
  touge: { towers: 0, tall: 1.5, trees: 13, grass: true, cliffs: false, pass: true, skyline: 1, beams: true, heroes: [['gas', 8, 26]] }, // the city lies far below
  canyon: { towers: 0, tall: 1, trees: 15, grass: true, cliffs: true, weather: 'dust', floor: 'dune', road: 0xb59a80, peaks: [0x7a3a22, 0xd98a55],
    skin: { grass: 'dune', pavement: 'dune', cliff: 'redrock', sand: 'dune' }, wood: [['cactus', 3.5, 7, 0.55], ['joshua', 4, 7, 0.3], ['sandrock', 2, 7, 0.12]], calm: [5.2, 8.6, 1],
    heroes: [['pumpjack', 11, 14], ['watertower', 15, 9], ['gas', 8, 26], ['saloon', 11, 13]] },
  monsoon: { towers: 0.9, dense: 330, tall: 1.4, trees: 30, grass: false, cliffs: false, weather: 'rain', lightning: true, peaks: [0x1a2230, 0x39455a],
    heroes: [['himeji', 44, 46], ['office', 130, 52], ['glass', 180, 48], ['shops', 20, 20], ['glassoffice', 52, 38], ['hotel', 38, 32], ['gas', 8, 26]] },
  frost: { towers: 0, tall: 1, trees: 10, grass: true, cliffs: false, pass: true, weather: 'snow', aurora: true, floor: 'snow', sea: 'ice', peaks: [0x6d87a6, 0xf4f8ff], road: 0x8a949e,
    skin: { grass: 'snow', pavement: 'snow', cliff: 'snowrock', sand: 'snow', tunnel: 'icewall' }, wood: [['snowpine', 8, 15, 1]],
    heroes: [['chalet', 13, 16], ['igloo', 4, 8], ['gas', 8, 26]] },
  farm: { towers: 0, tall: 1, trees: 21, grass: true, cliffs: false, floor: 'grass', peaks: [0x5a4326, 0xd9a763], road: 0xa89c88,
    wood: [['linden', 6, 9.5, 1]], heroes: [['watertower', 17, 10], ['gas', 8, 26]] },
  cloud: { towers: 0, tall: 1, trees: 1e9, grass: false, cliffs: false, air: true, sea: 'cloud', peaks: [0xb9c9e4, 0xffffff], heroes: [] },
  dock: { towers: 0.22, dense: 220, skyline: 0.9, tall: 1.3, trees: 60, grass: false, cliffs: false, beams: true, maybe: 'rain', heroes: [['office', 90, 46], ['gas', 8, 26], ['glassoffice', 46, 34]] },
  gpark: { towers: 0, tall: 1, trees: 9, grass: true, cliffs: false, peaks: [0x2f3d28, 0x93996f], heroes: [['hotel', 30, 28], ['gas', 8, 26], ['watertower', 16, 9]] },
  gnight: { towers: 0.92, dense: 340, tall: 1.5, trees: 30, grass: false, cliffs: false, beams: true, heroes: [['glass', 200, 52], ['office', 130, 52], ['deco', 170, 38], ['hotel', 38, 32], ['glassoffice', 54, 40], ['shops', 20, 20], ['tvtower', 210, 78]] },
  inferno: { towers: 0, tall: 1, trees: 17, grass: true, cliffs: true, weather: 'embers', floor: 'ash', sea: 'lava', dive: 0x6a1a04, peaks: [0x120a08, 0x4a2216], road: 0x7d7470,
    skin: { grass: 'ash', pavement: 'ash', cliff: 'basaltrock', sand: 'ash', seabed: 'lavabed' }, wood: [['basalt', 5, 16, 0.6], ['palm', 8, 11, 0.4]],
    heroes: [['moai', 14, 9], ['basalt', 26, 24]] },
};
for (const look of Object.values(LOOK)) { look.inland = look.wood || TREES.linden; look.seaside = look.pass ? look.inland : look.wood || TREES.palm; }
