// 6 Living Cities: Skylines-style Traffic Scenarios
// Every scenario launches with a pre-built bustling 3D city & active traffic congestion to solve!

function roadLine(x1, z1, x2, z2, ground = 'road', cost = 15, extra = {}) {
  const out = [];
  const sx = Math.sign(x2 - x1);
  const sz = Math.sign(z2 - z1);
  let x = x1;
  let z = z1;
  out.push({ gx: x, gz: z, ground, cost, ...extra });
  while (x !== x2 || z !== z2) {
    if (x !== x2) x += sx;
    else if (z !== z2) z += sz;
    out.push({ gx: x, gz: z, ground, cost, ...extra });
  }
  return out;
}

function fillRiver(colsByRow) {
  const out = [];
  for (const [z, x1, x2] of colsByRow) {
    for (let x = x1; x <= x2; x++) out.push([x, z]);
  }
  return out;
}

function buildScenario1() {
  // Downtown Gridlock — dense bustling city choked through one central avenue crossing
  const prebuilt = [
    ...roadLine(1, 6, 18, 6, 'road', 15),
    ...roadLine(1, 9, 6, 9, 'road', 15),
    ...roadLine(13, 9, 18, 9, 'road', 15),
    ...roadLine(1, 3, 6, 3, 'road', 15),
    ...roadLine(13, 3, 18, 3, 'road', 15),
    ...roadLine(9, 1, 9, 12, 'road', 15),
    ...roadLine(4, 3, 4, 9, 'road', 15),
    ...roadLine(15, 3, 15, 9, 'road', 15),
    ...roadLine(6, 3, 6, 9, 'road', 15),
    ...roadLine(13, 3, 13, 9, 'road', 15),
    ...roadLine(1, 1, 9, 1, 'road', 15),
    ...roadLine(9, 12, 18, 12, 'road', 15),
  ];

  const buildings = [
    // West Suburbs (Residential)
    { gx: 2, gz: 2, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 3, gz: 2, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 5, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 2, gz: 4, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 3, gz: 4, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 4, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 2, gz: 5, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 3, gz: 5, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 5, gz: 5, zone: 'res', kind: 'apt', role: 'both' },
    { gx: 2, gz: 7, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 3, gz: 7, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 5, gz: 7, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 2, gz: 8, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 3, gz: 8, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 5, gz: 8, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 2, gz: 10, zone: 'res', kind: 'house', traffic: false },
    { gx: 3, gz: 10, zone: 'res', kind: 'house', traffic: false },
    { gx: 4, gz: 10, zone: 'res', kind: 'apt', traffic: false },
    { gx: 5, gz: 10, zone: 'res', kind: 'house', traffic: false },

    // Central Downtown Skyscrapers (Commercial Core)
    { gx: 10, gz: 2, zone: 'com', kind: 'skyscraper', height: 6.2, role: 'dest' },
    { gx: 11, gz: 2, zone: 'com', kind: 'office', height: 4.5, role: 'dest' },
    { gx: 12, gz: 2, zone: 'com', kind: 'skyscraper', height: 5.4, role: 'dest' },
    { gx: 10, gz: 4, zone: 'com', kind: 'office', height: 4.8, role: 'dest' },
    { gx: 11, gz: 4, zone: 'com', kind: 'skyscraper', height: 7.4, role: 'dest' },
    { gx: 12, gz: 4, zone: 'com', kind: 'office', height: 4.2, role: 'dest' },
    { gx: 10, gz: 5, zone: 'com', kind: 'shop', role: 'dest' },
    { gx: 12, gz: 5, zone: 'com', kind: 'office', height: 5.2, role: 'dest' },
    { gx: 10, gz: 7, zone: 'com', kind: 'skyscraper', height: 6.8, role: 'dest' },
    { gx: 11, gz: 7, zone: 'com', kind: 'office', height: 4.4, role: 'dest' },
    { gx: 12, gz: 7, zone: 'com', kind: 'skyscraper', height: 5.9, role: 'dest' },
    { gx: 10, gz: 8, zone: 'civic', kind: 'hospital', role: 'both' },
    { gx: 12, gz: 8, zone: 'com', kind: 'shop', role: 'dest' },

    // East Industrial District
    { gx: 14, gz: 2, zone: 'ind', kind: 'warehouse', role: 'both' },
    { gx: 16, gz: 2, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 17, gz: 2, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 14, gz: 4, zone: 'ind', kind: 'factory', role: 'both' },
    { gx: 16, gz: 4, zone: 'ind', kind: 'warehouse', role: 'both' },
    { gx: 17, gz: 4, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 14, gz: 5, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 16, gz: 5, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 17, gz: 5, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 14, gz: 7, zone: 'ind', kind: 'factory', role: 'both' },
    { gx: 16, gz: 7, zone: 'ind', kind: 'warehouse', role: 'both' },
    { gx: 17, gz: 7, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 14, gz: 8, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 16, gz: 8, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 17, gz: 10, zone: 'ind', kind: 'warehouse', traffic: false },
    { gx: 16, gz: 10, zone: 'ind', kind: 'factory', traffic: false },
    { gx: 14, gz: 10, zone: 'ind', kind: 'warehouse', traffic: false },

    // North-west landmark plaza
    { gx: 7, gz: 2, zone: 'com', kind: 'shop', traffic: false },
    { gx: 8, gz: 2, zone: 'com', kind: 'office', height: 4.1, role: 'dest' },
    { gx: 7, gz: 4, zone: 'com', kind: 'apt', traffic: false },
    { gx: 8, gz: 4, zone: 'com', kind: 'office', height: 5.0, role: 'dest' },
    { gx: 7, gz: 8, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 8, gz: 8, zone: 'com', kind: 'shop', role: 'dest' },
    { gx: 7, gz: 10, zone: 'res', kind: 'house', traffic: false },
    { gx: 8, gz: 10, zone: 'res', kind: 'apt', role: 'origin' },
  ];

  return {
    id: 1,
    name: 'Downtown Gridlock',
    tag: 'SCENARIO 1',
    desc: 'West suburbs and East factories choke at a single central crossroads.',
    tip: 'Upgrade the central corridor to Avenue/Highway, add a Roundabout at the middle, or connect parallel bypass streets!',
    width: 20,
    height: 14,
    budget: 1400,
    targetFlow: 76,
    holdSeconds: 10,
    spawnInterval: 1.55,
    initialCars: 20,
    defaultTime: 'golden',
    rushHour: false,
    trees: 46,
    river: [],
    hills: [[0, 0], [1, 0], [18, 0], [19, 0], [0, 13], [19, 13]],
    parks: [[7, 5], [8, 5], [11, 5], [11, 8]],
    plazas: [[10, 6], [11, 6]],
    rocks: [[0, 12], [19, 1]],
    prebuilt,
    buildings,
    camera: { pos: [-16, 36, 40], target: [1, 0, 1.5] },
  };
}

function buildScenario2() {
  // The Single Bridge Crisis — river splits booming city with only 1 overloaded crossing!
  const river = fillRiver([
    [0, 9, 10], [1, 9, 10], [2, 9, 10], [3, 9, 10], [4, 9, 10],
    [5, 8, 9], [6, 8, 9], [7, 8, 9], [8, 9, 10], [9, 9, 10],
    [10, 10, 11], [11, 10, 11], [12, 9, 10], [13, 9, 10],
  ]);

  const prebuilt = [
    // West Bank Avenue & Suburb Grid
    ...roadLine(6, 1, 6, 12, 'avenue', 30),
    ...roadLine(2, 3, 6, 3, 'road', 15),
    ...roadLine(2, 6, 6, 6, 'road', 15),
    ...roadLine(2, 10, 6, 10, 'road', 15),
    ...roadLine(2, 3, 2, 10, 'road', 15),
    // ONLY ONE OVERLOADED BRIDGE across the river at z=6!
    ...roadLine(7, 6, 13, 6, 'road', 15),
    // East Bank Downtown Grid
    ...roadLine(13, 1, 13, 12, 'avenue', 30),
    ...roadLine(13, 3, 17, 3, 'road', 15),
    ...roadLine(13, 6, 17, 6, 'road', 15),
    ...roadLine(13, 10, 17, 10, 'road', 15),
    ...roadLine(17, 3, 17, 10, 'road', 15),
  ];

  const buildings = [
    // West Residential Skyline
    { gx: 1, gz: 2, zone: 'res', kind: 'house', traffic: false },
    { gx: 3, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 4, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 3, gz: 4, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 4, gz: 4, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 4, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 3, gz: 5, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 5, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 3, gz: 7, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 4, gz: 7, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 7, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 3, gz: 8, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 4, gz: 8, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 5, gz: 9, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 3, gz: 11, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 4, gz: 11, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 11, zone: 'ind', kind: 'factory', role: 'origin' },

    // East Commercial Downtown & Waterfront
    { gx: 12, gz: 2, zone: 'com', kind: 'office', height: 4.4, role: 'dest' },
    { gx: 14, gz: 2, zone: 'com', kind: 'skyscraper', height: 6.5, role: 'dest' },
    { gx: 15, gz: 2, zone: 'com', kind: 'skyscraper', height: 7.8, role: 'dest' },
    { gx: 16, gz: 2, zone: 'com', kind: 'office', height: 5.0, role: 'dest' },
    { gx: 14, gz: 4, zone: 'com', kind: 'skyscraper', height: 8.2, role: 'dest' },
    { gx: 15, gz: 4, zone: 'com', kind: 'office', height: 5.4, role: 'dest' },
    { gx: 16, gz: 4, zone: 'com', kind: 'shop', role: 'dest' },
    { gx: 14, gz: 5, zone: 'civic', kind: 'hospital', role: 'both' },
    { gx: 16, gz: 5, zone: 'com', kind: 'skyscraper', height: 6.2, role: 'dest' },
    { gx: 14, gz: 7, zone: 'com', kind: 'skyscraper', height: 7.2, role: 'dest' },
    { gx: 15, gz: 7, zone: 'com', kind: 'office', height: 4.8, role: 'dest' },
    { gx: 16, gz: 7, zone: 'com', kind: 'shop', role: 'dest' },
    { gx: 14, gz: 8, zone: 'com', kind: 'office', height: 5.5, role: 'dest' },
    { gx: 16, gz: 8, zone: 'com', kind: 'skyscraper', height: 6.0, role: 'dest' },
    { gx: 14, gz: 11, zone: 'ind', kind: 'port', role: 'both' },
    { gx: 15, gz: 11, zone: 'ind', kind: 'warehouse', role: 'both' },
    { gx: 16, gz: 11, zone: 'ind', kind: 'factory', role: 'both' },
  ];

  return {
    id: 2,
    name: 'Single Bridge Crisis',
    tag: 'SCENARIO 2',
    desc: 'An entire river city shares one overloaded bridge. Build new crossings fast!',
    tip: 'Span 2 more Bridges (or Highway Bridges) across the north & south riverbanks to split traffic!',
    width: 20,
    height: 14,
    budget: 1600,
    targetFlow: 78,
    holdSeconds: 10,
    spawnInterval: 1.4,
    initialCars: 24,
    defaultTime: 'day',
    rushHour: true,
    trees: 48,
    river,
    hills: [[0, 0], [0, 1], [19, 0], [19, 1], [19, 12], [19, 13]],
    parks: [[7, 2], [7, 10], [12, 5], [12, 8]],
    rocks: [[11, 1], [8, 12]],
    prebuilt,
    buildings,
    camera: { pos: [-18, 38, 42], target: [0, 0, 1] },
  };
}

function buildScenario3() {
  // Stadium Rush Hour — massive oval stadium dumping crowds into downtown
  const prebuilt = [
    ...roadLine(2, 5, 17, 5, 'avenue', 30),
    ...roadLine(2, 9, 17, 9, 'road', 15),
    ...roadLine(2, 5, 2, 11, 'road', 15),
    ...roadLine(6, 2, 6, 12, 'road', 15),
    ...roadLine(10, 4, 10, 12, 'road', 15),
    ...roadLine(14, 2, 14, 12, 'road', 15),
    ...roadLine(17, 5, 17, 11, 'road', 15),
    ...roadLine(6, 2, 14, 2, 'road', 15),
  ];
  // Put a stressed signal right below stadium
  prebuilt.push({ gx: 10, gz: 5, ground: 'avenue', signal: true });

  const buildings = [
    // Giant City Stadium at north center!
    { gx: 10, gz: 3, zone: 'civic', kind: 'stadium', role: 'both', rate: 2.2 },

    // Flanking north parking / commercial
    { gx: 7, gz: 1, zone: 'com', kind: 'shop', traffic: false },
    { gx: 8, gz: 1, zone: 'com', kind: 'office', height: 4.1, traffic: false },
    { gx: 12, gz: 1, zone: 'com', kind: 'office', height: 4.6, traffic: false },
    { gx: 13, gz: 1, zone: 'com', kind: 'shop', traffic: false },
    { gx: 7, gz: 3, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 8, gz: 3, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 12, gz: 3, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 13, gz: 3, zone: 'res', kind: 'apt', role: 'origin' },

    // Dense Downtown south of the stadium
    { gx: 3, gz: 6, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 4, gz: 6, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 5, gz: 6, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 7, gz: 6, zone: 'com', kind: 'skyscraper', height: 6.4, role: 'dest' },
    { gx: 8, gz: 6, zone: 'com', kind: 'skyscraper', height: 7.5, role: 'dest' },
    { gx: 9, gz: 6, zone: 'com', kind: 'office', height: 5.0, role: 'dest' },
    { gx: 11, gz: 6, zone: 'com', kind: 'skyscraper', height: 8.4, role: 'dest' },
    { gx: 12, gz: 6, zone: 'com', kind: 'office', height: 5.3, role: 'dest' },
    { gx: 13, gz: 6, zone: 'com', kind: 'skyscraper', height: 6.8, role: 'dest' },
    { gx: 15, gz: 6, zone: 'com', kind: 'office', height: 4.4, role: 'dest' },
    { gx: 16, gz: 6, zone: 'res', kind: 'apt', role: 'origin' },

    { gx: 3, gz: 8, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 4, gz: 8, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 5, gz: 8, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 7, gz: 8, zone: 'com', kind: 'office', height: 4.8, role: 'dest' },
    { gx: 8, gz: 8, zone: 'com', kind: 'skyscraper', height: 6.2, role: 'dest' },
    { gx: 11, gz: 8, zone: 'com', kind: 'office', height: 5.1, role: 'dest' },
    { gx: 12, gz: 8, zone: 'com', kind: 'skyscraper', height: 6.6, role: 'dest' },
    { gx: 15, gz: 8, zone: 'ind', kind: 'warehouse', role: 'both' },
    { gx: 16, gz: 8, zone: 'ind', kind: 'factory', role: 'origin' },

    { gx: 3, gz: 10, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 4, gz: 10, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 7, gz: 10, zone: 'com', kind: 'shop', role: 'dest' },
    { gx: 8, gz: 10, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 12, gz: 10, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 13, gz: 10, zone: 'civic', kind: 'hospital', role: 'both' },
    { gx: 15, gz: 10, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 16, gz: 10, zone: 'ind', kind: 'warehouse', role: 'origin' },
  ];

  return {
    id: 3,
    name: 'Stadium Rush Hour',
    tag: 'SCENARIO 3',
    desc: 'Match day! The City Stadium floods downtown avenues with cars, buses & taxis.',
    tip: 'Drop a Roundabout or Interchange along the central spine & add fast Highway exits!',
    width: 20,
    height: 14,
    budget: 1800,
    targetFlow: 76,
    holdSeconds: 12,
    spawnInterval: 1.25,
    initialCars: 26,
    defaultTime: 'night',
    rushHour: true,
    trees: 40,
    river: [],
    hills: [[0, 0], [1, 0], [18, 0], [19, 0], [0, 1], [19, 1]],
    parks: [[9, 7], [10, 7], [4, 3], [16, 3]],
    plazas: [[9, 3], [11, 3]],
    rocks: [[0, 12], [19, 12]],
    prebuilt,
    buildings,
    camera: { pos: [-16, 44, -40], target: [2, 0, -2] },
  };
}

function buildScenario4() {
  // Highway Bottleneck — colliding intercity freeways need a 3x3 Grade-Separated Interchange
  const prebuilt = [
    // East-West Highway colliding right in the middle
    ...roadLine(0, 7, 19, 7, 'highway', 45),
    // North-South Highway slamming straight into the E-W highway at (10,7)!
    ...roadLine(10, 0, 10, 13, 'highway', 45),
    // Side city collector avenues
    ...roadLine(3, 3, 7, 3, 'avenue', 30),
    ...roadLine(3, 3, 3, 11, 'road', 15),
    ...roadLine(3, 11, 7, 11, 'road', 15),
    ...roadLine(13, 3, 17, 3, 'avenue', 30),
    ...roadLine(17, 3, 17, 11, 'road', 15),
    ...roadLine(13, 11, 17, 11, 'road', 15),
    // Small ramps connecting side grids into main highway
    ...roadLine(5, 3, 5, 7, 'road', 15),
    ...roadLine(15, 7, 15, 11, 'road', 15),
    ...roadLine(10, 3, 13, 3, 'road', 15),
    ...roadLine(7, 11, 10, 11, 'road', 15),
  ];

  const buildings = [
    // NW Residential Hills
    { gx: 2, gz: 2, zone: 'res', kind: 'house', traffic: false },
    { gx: 4, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 6, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 4, gz: 4, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 6, gz: 4, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 2, gz: 5, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 2, gz: 9, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 4, gz: 9, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 4, gz: 10, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 6, gz: 10, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 6, gz: 12, zone: 'res', kind: 'apt', role: 'origin' },

    // NE Downtown Glass Towers
    { gx: 13, gz: 2, zone: 'com', kind: 'skyscraper', height: 7.4, role: 'dest' },
    { gx: 14, gz: 2, zone: 'com', kind: 'skyscraper', height: 8.6, role: 'dest' },
    { gx: 16, gz: 2, zone: 'com', kind: 'office', height: 5.5, role: 'dest' },
    { gx: 14, gz: 4, zone: 'com', kind: 'skyscraper', height: 6.9, role: 'dest' },
    { gx: 15, gz: 4, zone: 'com', kind: 'office', height: 4.8, role: 'dest' },
    { gx: 16, gz: 4, zone: 'com', kind: 'skyscraper', height: 6.1, role: 'dest' },
    { gx: 18, gz: 5, zone: 'com', kind: 'office', height: 4.5, traffic: false },
    { gx: 18, gz: 9, zone: 'com', kind: 'shop', traffic: false },

    // SE Industrial Logistics Park
    { gx: 14, gz: 9, zone: 'ind', kind: 'factory', role: 'both' },
    { gx: 16, gz: 9, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 14, gz: 10, zone: 'ind', kind: 'warehouse', role: 'both' },
    { gx: 16, gz: 10, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 14, gz: 12, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 16, gz: 12, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 11, gz: 1, zone: 'com', kind: 'office', height: 5.2, role: 'dest' },
    { gx: 9, gz: 12, zone: 'civic', kind: 'stadium', role: 'both', rate: 1.6 },
  ];

  return {
    id: 4,
    name: 'Highway Bottleneck',
    tag: 'SCENARIO 4',
    desc: 'Two colliding intercity freeways grind to a halt at a flat 4-way crossing.',
    tip: 'Drop a 3×3 Interchange (5) directly onto the center crossing (10,7) to restore free-flow speeds!',
    width: 20,
    height: 14,
    budget: 1850,
    targetFlow: 80,
    holdSeconds: 12,
    spawnInterval: 1.15,
    initialCars: 28,
    defaultTime: 'day',
    rushHour: true,
    trees: 48,
    river: [],
    hills: [[0, 0], [1, 0], [0, 1], [19, 0], [18, 0], [19, 13]],
    parks: [[7, 5], [12, 5], [7, 9], [12, 9]],
    rocks: [[1, 12], [18, 12]],
    prebuilt,
    buildings,
    camera: { pos: [0, 39, 44], target: [0, 0, 1.5] },
  };
}

function buildScenario5() {
  // Harbor Cargo Jam — Industrial container port vs downtown commuters across bay channels
  const river = fillRiver([
    [0, 6, 7], [1, 6, 7], [2, 6, 7], [3, 6, 7], [4, 6, 7],
    [5, 6, 7], [6, 6, 7], [7, 6, 7], [8, 6, 7], [9, 6, 7],
    [10, 6, 8], [11, 6, 8], [12, 6, 8], [13, 6, 8],
    [0, 14, 15], [1, 14, 15], [2, 14, 15], [3, 14, 15],
    [4, 14, 15], [5, 14, 15],
  ]);

  const prebuilt = [
    // Port Peninsula (West)
    ...roadLine(2, 2, 2, 11, 'avenue', 30),
    ...roadLine(2, 6, 17, 6, 'avenue', 30), // Single crowded arterial spanning the whole bay!
    ...roadLine(2, 2, 4, 2, 'road', 15),
    ...roadLine(2, 11, 4, 11, 'road', 15),
    ...roadLine(4, 2, 4, 11, 'road', 15),
    // Central Island Downtown
    ...roadLine(10, 2, 10, 11, 'avenue', 30),
    ...roadLine(10, 2, 12, 2, 'road', 15),
    ...roadLine(10, 11, 17, 11, 'road', 15),
    ...roadLine(12, 2, 12, 11, 'road', 15),
    // East Residential District
    ...roadLine(17, 2, 17, 11, 'avenue', 30),
  ];

  const buildings = [
    // Industrial Harbor & Crane Docks (West)
    { gx: 1, gz: 3, zone: 'ind', kind: 'port', role: 'origin', rate: 1.5 },
    { gx: 1, gz: 5, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 1, gz: 8, zone: 'ind', kind: 'port', role: 'origin', rate: 1.5 },
    { gx: 1, gz: 10, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 3, gz: 3, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 3, gz: 4, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 3, gz: 8, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 3, gz: 10, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 5, gz: 3, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 5, gz: 9, zone: 'ind', kind: 'warehouse', role: 'origin' },

    // Central Island Downtown Skyscrapers
    { gx: 9, gz: 3, zone: 'com', kind: 'skyscraper', height: 7.5, role: 'dest' },
    { gx: 9, gz: 4, zone: 'com', kind: 'office', height: 5.2, role: 'dest' },
    { gx: 11, gz: 3, zone: 'com', kind: 'skyscraper', height: 8.8, role: 'dest' },
    { gx: 11, gz: 4, zone: 'com', kind: 'skyscraper', height: 6.4, role: 'dest' },
    { gx: 11, gz: 5, zone: 'com', kind: 'shop', role: 'dest' },
    { gx: 9, gz: 8, zone: 'civic', kind: 'hospital', role: 'both' },
    { gx: 11, gz: 8, zone: 'com', kind: 'skyscraper', height: 7.0, role: 'dest' },
    { gx: 11, gz: 9, zone: 'com', kind: 'office', height: 4.8, role: 'dest' },
    { gx: 13, gz: 8, zone: 'com', kind: 'skyscraper', height: 6.1, role: 'dest' },
    { gx: 13, gz: 10, zone: 'com', kind: 'office', height: 5.0, role: 'dest' },

    // East Bank Residential Suburbs
    { gx: 16, gz: 2, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 16, gz: 4, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 16, gz: 7, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 16, gz: 9, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 18, gz: 3, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 18, gz: 5, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 18, gz: 8, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 18, gz: 10, zone: 'res', kind: 'house', role: 'origin' },
  ];

  return {
    id: 5,
    name: 'Harbor Cargo Jam',
    tag: 'SCENARIO 5',
    desc: 'Heavy semi-trucks haul port cargo through the heart of downtown across one bridge.',
    tip: 'Build a north & south freight bypass highway with steel-arch bridges across the bay!',
    width: 20,
    height: 14,
    budget: 2100,
    targetFlow: 80,
    holdSeconds: 12,
    spawnInterval: 1.15,
    initialCars: 28,
    defaultTime: 'golden',
    rushHour: true,
    trees: 42,
    river,
    hills: [[19, 0], [19, 1], [19, 12], [19, 13]],
    parks: [[9, 10], [14, 9]],
    rocks: [[5, 1], [13, 1]],
    prebuilt,
    buildings,
    camera: { pos: [-14, 41, 44], target: [0, 0, 1.5] },
  };
}

function buildScenario6() {
  // Metropolis Meltdown — full sprawling golden-to-night skyline with dual rivers & stadium
  const river = fillRiver([
    [0, 6, 6], [1, 6, 6], [2, 6, 6], [3, 6, 6], [4, 6, 6], [5, 6, 6], [6, 6, 6],
    [7, 6, 6], [8, 6, 6], [9, 6, 6], [10, 6, 6], [11, 6, 6], [12, 6, 6], [13, 6, 6],
    [0, 14, 14], [1, 14, 14], [2, 14, 14], [3, 14, 14], [4, 14, 14], [5, 14, 14], [6, 14, 14],
    [7, 14, 14], [8, 14, 14], [9, 14, 14], [10, 14, 14], [11, 14, 14], [12, 14, 14], [13, 14, 14],
  ]);

  const prebuilt = [
    // Main E-W Expressway spanning both rivers at z=7
    ...roadLine(0, 7, 20, 7, 'highway', 45),
    // West industrial grid
    ...roadLine(2, 2, 2, 11, 'avenue', 30),
    ...roadLine(4, 2, 4, 11, 'road', 15),
    ...roadLine(2, 2, 4, 2, 'road', 15),
    ...roadLine(2, 11, 4, 11, 'road', 15),
    // Central Manhattan island
    ...roadLine(10, 0, 10, 13, 'avenue', 30),
    ...roadLine(8, 3, 12, 3, 'road', 15),
    ...roadLine(8, 10, 12, 10, 'road', 15),
    ...roadLine(8, 3, 8, 10, 'road', 15),
    ...roadLine(12, 3, 12, 10, 'road', 15),
    // East suburban beltway
    ...roadLine(17, 2, 17, 11, 'avenue', 30),
    ...roadLine(17, 2, 19, 2, 'road', 15),
    ...roadLine(17, 11, 19, 11, 'road', 15),
    ...roadLine(19, 2, 19, 11, 'road', 15),
  ];

  const buildings = [
    // West Port & Industry
    { gx: 1, gz: 3, zone: 'ind', kind: 'port', role: 'origin', rate: 1.4 },
    { gx: 1, gz: 5, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 1, gz: 9, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 1, gz: 11, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 3, gz: 3, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 3, gz: 5, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 3, gz: 9, zone: 'ind', kind: 'factory', role: 'origin' },
    { gx: 3, gz: 10, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 5, gz: 3, zone: 'ind', kind: 'warehouse', role: 'origin' },
    { gx: 5, gz: 10, zone: 'ind', kind: 'factory', role: 'origin' },

    // Central Island Towering Skyline + Stadium
    { gx: 9, gz: 2, zone: 'civic', kind: 'stadium', role: 'both', rate: 1.8 },
    { gx: 11, gz: 2, zone: 'com', kind: 'skyscraper', height: 8.6, role: 'dest' },
    { gx: 9, gz: 4, zone: 'com', kind: 'skyscraper', height: 9.8, role: 'dest' },
    { gx: 11, gz: 4, zone: 'com', kind: 'skyscraper', height: 7.4, role: 'dest' },
    { gx: 9, gz: 5, zone: 'com', kind: 'office', height: 5.5, role: 'dest' },
    { gx: 11, gz: 5, zone: 'com', kind: 'skyscraper', height: 6.9, role: 'dest' },
    { gx: 9, gz: 8, zone: 'com', kind: 'skyscraper', height: 8.2, role: 'dest' },
    { gx: 11, gz: 8, zone: 'com', kind: 'skyscraper', height: 9.0, role: 'dest' },
    { gx: 9, gz: 9, zone: 'civic', kind: 'hospital', role: 'both' },
    { gx: 11, gz: 9, zone: 'com', kind: 'office', height: 5.8, role: 'dest' },
    { gx: 9, gz: 11, zone: 'com', kind: 'skyscraper', height: 7.1, role: 'dest' },
    { gx: 11, gz: 11, zone: 'com', kind: 'office', height: 5.2, role: 'dest' },

    // East Suburbs
    { gx: 16, gz: 3, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 16, gz: 5, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 16, gz: 9, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 16, gz: 11, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 18, gz: 3, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 18, gz: 4, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 18, gz: 5, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 18, gz: 9, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 18, gz: 10, zone: 'res', kind: 'house', role: 'origin' },
    { gx: 18, gz: 11, zone: 'res', kind: 'apt', role: 'origin' },
    { gx: 20, gz: 3, zone: 'res', kind: 'house', traffic: false },
    { gx: 20, gz: 10, zone: 'res', kind: 'house', traffic: false },
  ];

  return {
    id: 6,
    name: 'Metropolis Meltdown',
    tag: 'SCENARIO 6',
    desc: 'Full dual-river metropolis during rush hour. Engineer a master highway network!',
    tip: 'Add twin river bridges, upgrade central island junctions to Interchanges/Roundabouts, and sustain 82% flow!',
    width: 21,
    height: 14,
    budget: 2600,
    targetFlow: 82,
    holdSeconds: 14,
    spawnInterval: 1.0,
    initialCars: 34,
    defaultTime: 'night',
    rushHour: true,
    trees: 44,
    river,
    hills: [[0, 0], [0, 1], [20, 0], [20, 13]],
    parks: [[7, 2], [13, 11]],
    rocks: [[7, 12], [13, 1]],
    prebuilt,
    buildings,
    camera: { pos: [-10, 44, 48], target: [0, 0, 1.5] },
  };
}

export const LEVELS = [
  buildScenario1(),
  buildScenario2(),
  buildScenario3(),
  buildScenario4(),
  buildScenario5(),
  buildScenario6(),
];
