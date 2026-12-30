export const CELL = 4.0;
export const HALF = CELL / 2;

export const GROUND_Y = 0.0;
export const ROAD_Y = 0.07;
export const ELEV_Y = 2.25;
export const WATER_Y = -0.36;
export const RIVERBED_Y = -1.1;

export const LANE_OFFSET = 0.62;
export const HWY_LANE_OFFSET = 0.86;

export const ROAD_WIDTH = 2.38;
export const AVENUE_WIDTH = 3.0;
export const HWY_WIDTH = 3.24;
export const BRIDGE_DECK_THICKNESS = 0.26;

// Roundabout 3x3 geometry (relative to center cell)
export const RB_RING_R = 3.25;
export const RB_INNER_R = 2.02;
export const RB_OUTER_R = 4.44;

// Cardinal direction indices
export const DIR = { N: 0, E: 1, S: 2, W: 3 };
export const DX = [0, 1, 0, -1];
export const DZ = [-1, 0, 1, 0];
export const OPP = [2, 3, 0, 1];
export const RIGHT_X = [1, 0, -1, 0];
export const RIGHT_Z = [0, 1, 0, -1];

export const TOOL_COST = {
  road: 15,
  avenue: 30,
  highway: 45,
  bridge: 65,
  roundabout: 160,
  interchange: 320,
  signal: 40,
};

export const REFUND_RATIO = 0.85;

// Urban zoning palette (natural architectural tones, not toy primaries)
export const ZONES = {
  res: { name: 'Residential', hex: 0x56b870, css: '#56b870' },
  com: { name: 'Commercial', hex: 0x3b82f6, css: '#3b82f6' },
  ind: { name: 'Industrial', hex: 0xf59e0b, css: '#f59e0b' },
  civic: { name: 'Landmark', hex: 0xe05a47, css: '#e05a47' },
};

// Realistic urban vehicle color palettes
export const CAR_PALETTES = {
  sedan: [0xe2e8f0, 0x334155, 0x2563eb, 0xb91c1c, 0x0f766e, 0x64748b, 0xf8fafc, 0xd97706],
  suv: [0x1e293b, 0x475569, 0x7c2d12, 0x1e40af, 0xf1f5f9, 0x365314],
  taxi: [0xfacc15],
  van: [0xf8fafc, 0xe2e8f0, 0x93c5fd, 0xfde68a],
  bus: [0x0284c7, 0xd97706, 0x0d9488],
  truck: [0xdc2626, 0x2563eb, 0x475569, 0x0f766e, 0xea580c],
  ambulance: [0xf8fafc],
};

// Legacy color alias kept for particle bursts
export const DISTRICTS = {
  coral: { name: 'Downtown', hex: 0xe05a47, css: '#e05a47' },
  teal: { name: 'Harbor', hex: 0x0d9488, css: '#0d9488' },
  amber: { name: 'Industrial', hex: 0xd97706, css: '#d97706' },
  indigo: { name: 'Commercial', hex: 0x2563eb, css: '#2563eb' },
};

export const SPEED_LIMIT = {
  road: 5.4,
  avenue: 7.4,
  bridge: 6.8,
  highway: 11.4,
  highway_bridge: 11.4,
  roundabout: 6.2,
  interchange: 10.2,
  ramp: 6.4,
  building: 3.6,
};

// Time-of-day atmospheric presets (Cities: Skylines daylight -> golden dusk -> glowing night)
export const TIME_PRESETS = {
  day: {
    label: 'Day',
    skyTop: 0x5ca4e8,
    skyHorizon: 0xdcebf8,
    fogColor: 0xd4e5f5,
    fogNear: 78,
    fogFar: 210,
    hemiSky: 0xf4f9ff,
    hemiGround: 0x6e8c5b,
    hemiInt: 0.92,
    sunColor: 0xfff3dc,
    sunInt: 1.48,
    sunPos: [38, 56, 28],
    rimColor: 0x99ccff,
    rimInt: 0.36,
    windowEmissive: 0.08,
    lampOn: false,
    headlightInt: 0.15,
    exposure: 1.04,
    waterColor: 0x2c83b8,
  },
  golden: {
    label: 'Golden',
    skyTop: 0x45629c,
    skyHorizon: 0xffb37a,
    fogColor: 0xe6ad8a,
    fogNear: 68,
    fogFar: 195,
    hemiSky: 0xffc899,
    hemiGround: 0x4f4438,
    hemiInt: 0.72,
    sunColor: 0xff9e57,
    sunInt: 1.72,
    sunPos: [62, 18, 22],
    rimColor: 0x7aa7e0,
    rimInt: 0.42,
    windowEmissive: 0.52,
    lampOn: true,
    headlightInt: 0.85,
    exposure: 1.08,
    waterColor: 0x2e6487,
  },
  night: {
    label: 'Night',
    skyTop: 0x0b1224,
    skyHorizon: 0x1e2e4f,
    fogColor: 0x142038,
    fogNear: 62,
    fogFar: 175,
    hemiSky: 0x3b5891,
    hemiGround: 0x161b26,
    hemiInt: 0.58,
    sunColor: 0x8fb4f5,
    sunInt: 0.72,
    sunPos: [-36, 42, -26],
    rimColor: 0x335a9c,
    rimInt: 0.4,
    windowEmissive: 0.9,
    lampOn: true,
    headlightInt: 1.65,
    exposure: 1.12,
    waterColor: 0x143352,
  },
};

export const MAX_DEST_QUEUE = 12;
export const OVERCROWD_FAIL_TIME = 24.0;

export function gridToWorld(gx, gz, width, height) {
  return {
    x: (gx - (width - 1) / 2) * CELL,
    z: (gz - (height - 1) / 2) * CELL,
  };
}

export function worldToGrid(wx, wz, width, height) {
  const gx = Math.round(wx / CELL + (width - 1) / 2);
  const gz = Math.round(wz / CELL + (height - 1) / 2);
  return { gx, gz };
}

export function inBounds(gx, gz, width, height) {
  return gx >= 0 && gx < width && gz >= 0 && gz < height;
}
