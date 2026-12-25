/**
 * The built-in city maps (Neon City WCA and Dogtown) and the locations painted on them. Every campaign receives
 * them the first time its maps are read; from then on they are the DM's to edit.
 */
import type { MapLocationKind, MapTerritoryColor } from "@neom/shared";

export interface DefaultLocation {
  name: string;
  kind: MapLocationKind;
  /** Pixel position on the artwork (`width` × `height` of its map); stored as a percentage. */
  px: [number, number];
  summary?: string;
  controlledBy?: string;
  description?: string;
  /** Travel: slug of the map this place leads to. */
  linkSlug?: string;
}
export interface DefaultTerritory {
  name: string;
  color: MapTerritoryColor;
  /** Corners in pixels on the artwork, following the painted border. */
  px: [number, number][];
  controlPercent: number;
  summary: string;
}
export interface DefaultMap {
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  width: number;
  height: number;
  locations: DefaultLocation[];
  territories: DefaultTerritory[];
}

const MS = "MS-1337";
const CB = "Chimer Bloods";
const CED = "Chromatic East Dragons";
const MW = "Metal Wings";
const VVZ = "VVZ";

export const DEFAULT_MAPS: DefaultMap[] = [
  {
    slug: "neon-city-wca",
    name: "Neon City: WCA",
    subtitle: "Working Class Area",
    description: "Area 28.4 km² · Population ~4.2 M · Workers, technicians, low-mid class · Status: high tension · 5 gangs.\nGang control: Chimer Bloods ~22%, Chromatic East Dragons ~20%, MS-1337 ~18%, Metal Wings ~17%, VVZ ~15%, contested zones ~8%.",
    imageUrl: "/maps/neon-city-wca-v2.webp",
    width: 1671,
    height: 941,
    locations: [
      { name: "Río Alto Favelas", kind: "residential", px: [324, 228], controlledBy: MS },
      { name: "Los Puentes District", kind: "district", px: [550, 249], controlledBy: MS },
      { name: "Barrio 1337", kind: "district", px: [516, 353], controlledBy: MS },
      { name: "The Pit", kind: "entertainment", px: [807, 126], controlledBy: CB, summary: "Fight clubs · Underground fights · Betting" },
      { name: "Bloodworks", kind: "market", px: [964, 164], controlledBy: CB, summary: "Augments" },
      { name: "Chimer Row", kind: "district", px: [740, 317], controlledBy: CB },
      { name: "Meatyard", kind: "industrial", px: [907, 308], controlledBy: CB, summary: "Processing" },
      { name: "Kaijin District", kind: "district", px: [1121, 155], controlledBy: CED },
      { name: "Silkline", kind: "market", px: [1404, 300], controlledBy: CED, summary: "Trade" },
      { name: "Neon Lotus", kind: "entertainment", px: [1185, 349], controlledBy: CED, summary: "Nightlife · Entertainment · High traffic" },
      { name: "Dragon Gate", kind: "landmark", px: [1045, 359], controlledBy: CED },
      { name: "Ironhill", kind: "residential", px: [330, 404], controlledBy: MW, summary: "Residential" },
      { name: "Whitecliff", kind: "district", px: [448, 481], controlledBy: MW, summary: "Boulevard" },
      { name: "Steelworks", kind: "industrial", px: [357, 555], controlledBy: MW, summary: "Factories" },
      { name: "Hangar 7", kind: "industrial", px: [370, 619], controlledBy: MW, summary: "Maintenance" },
      { name: "Volgraad District", kind: "district", px: [1080, 440], controlledBy: VVZ },
      { name: "Kalinin Blocks", kind: "residential", px: [1047, 512], controlledBy: VVZ, summary: "Housing" },
      { name: "Red Square", kind: "market", px: [1062, 575], controlledBy: VVZ, summary: "Market" },
      { name: "Vostok Industries", kind: "industrial", px: [1335, 569], controlledBy: VVZ },
      { name: "WCA Central Hub", kind: "landmark", px: [834, 445], controlledBy: "Neutral", summary: "Commerce · Transit · Neutral" },
      { name: "Workers' Plaza", kind: "landmark", px: [637, 420] },
      { name: "Union District", kind: "district", px: [655, 487], summary: "Worker HQ · Events · Protests" },
      { name: "WCA Station", kind: "transit", px: [706, 551], summary: "Metro · Inter-district travel" },
      { name: "Transit Yard", kind: "transit", px: [888, 560] },
      { name: "Aethel 1001 Nights", kind: "entertainment", px: [1296, 442] },
      { name: "Lazarus", kind: "landmark", px: [518, 765], summary: "Animal shelter & dairy products" },
      { name: "WCA Industrial Belt", kind: "industrial", px: [774, 722] },
      { name: "The Yards", kind: "industrial", px: [911, 657], summary: "Containers · Storage · Trade" },
      { name: "Refinery Complex", kind: "industrial", px: [1253, 711], summary: "Fuel · Chems · Corp contracts" },
      { name: "Power Plant α", kind: "industrial", px: [322, 743], summary: "Main power grid (WCA)" },
      { name: "Water Treatment", kind: "industrial", px: [562, 842] },
      { name: "Recycling", kind: "industrial", px: [667, 847] },
      { name: "WCA Port", kind: "transit", px: [1294, 850], summary: "Cargo only" },
      { name: "The Wastelands", kind: "danger", px: [231, 827], summary: "Restricted" },
      { name: "To Dogtown", kind: "exit", px: [553, 64], summary: "Bridge to the scrap district", linkSlug: "dogtown" },
      { name: "Neon City Central Bridge", kind: "exit", px: [1465, 80], summary: "To NFC" },
    ],
    territories: [
      { name: MS, color: "crimson", controlPercent: 18, summary: "Weapons · Smuggling · Street power", px: [[145, 252], [180, 232], [215, 202], [240, 206], [275, 186], [325, 193], [383, 213], [430, 202], [470, 180], [495, 191], [520, 173], [548, 152], [595, 146], [606, 160], [602, 188], [635, 202], [667, 222], [655, 240], [625, 250], [600, 278], [632, 296], [636, 328], [600, 352], [585, 370], [520, 388], [470, 404], [445, 422], [415, 415], [388, 402], [352, 375], [312, 351], [275, 361], [245, 361], [235, 388], [212, 392], [194, 389], [163, 392], [205, 368], [207, 347], [232, 333], [235, 318], [211, 305], [208, 283], [175, 268]] },
      { name: CB, color: "magenta", controlPercent: 22, summary: "Augments · Combat · Shimmer", px: [[662, 165], [665, 138], [695, 135], [735, 118], [760, 110], [800, 90], [850, 60], [900, 38], [945, 40], [975, 58], [1010, 65], [1030, 80], [1030, 95], [985, 120], [1005, 135], [1050, 153], [1030, 180], [1032, 213], [985, 235], [945, 275], [968, 290], [968, 330], [895, 360], [840, 372], [780, 385], [745, 370], [700, 345], [636, 328], [632, 296], [600, 278], [625, 250], [655, 240], [667, 222], [635, 202]] },
      { name: CED, color: "amber", controlPercent: 20, summary: "Trade · Tech · Entertainment", px: [[1030, 80], [1080, 90], [1110, 100], [1118, 120], [1180, 135], [1182, 150], [1225, 165], [1228, 185], [1262, 200], [1290, 232], [1320, 240], [1345, 230], [1390, 233], [1420, 243], [1435, 260], [1495, 270], [1520, 278], [1515, 300], [1490, 315], [1450, 316], [1435, 325], [1430, 350], [1378, 374], [1330, 368], [1240, 372], [1170, 388], [1095, 378], [1000, 385], [940, 372], [895, 360], [968, 330], [968, 290], [945, 275], [985, 235], [1032, 213], [1030, 180], [1050, 153], [1005, 135], [985, 120], [1030, 95]] },
      { name: MW, color: "blue", controlPercent: 17, summary: "Security · Militias · Industry", px: [[163, 392], [194, 389], [212, 392], [235, 388], [245, 361], [275, 361], [312, 351], [352, 375], [388, 402], [415, 415], [445, 422], [500, 455], [545, 490], [560, 520], [530, 555], [490, 590], [455, 640], [390, 662], [330, 655], [270, 625], [225, 592], [180, 578], [110, 555], [78, 535], [15, 497], [25, 465], [45, 440], [50, 420], [90, 412], [110, 427], [160, 412]] },
      { name: VVZ, color: "lime", controlPercent: 15, summary: "Logistics · Heavy industry · Soldiers", px: [[1080, 392], [1120, 402], [1140, 425], [1175, 445], [1215, 452], [1270, 480], [1300, 480], [1355, 472], [1385, 460], [1400, 462], [1405, 480], [1435, 487], [1445, 505], [1502, 519], [1450, 550], [1425, 585], [1350, 612], [1265, 598], [1170, 583], [1120, 608], [1050, 622], [935, 570], [932, 550], [970, 515], [975, 480], [1000, 470], [1002, 445], [1033, 430], [1040, 405]] },
    ],
  },
  {
    slug: "dogtown",
    name: "Dogtown",
    subtitle: "The Scrap District",
    description: "A forgotten district of scrap, shacks and survivors. No law. No corp. Just gangs, drugs, and opportunity for those who can take it.\nGangs present: Chromatic East Dragons, Chimer Bloods, MS-1337, Sand Brokers, Metal Wings, VVZ, Shimmer Bloods.",
    imageUrl: "/maps/dogtown.jpg",
    width: 1536,
    height: 1024,
    locations: [
      { name: "Iron Jaw Pub", kind: "entertainment", px: [745, 490], summary: "Gathering hub" },
      { name: "The Junkyard", kind: "industrial", px: [530, 278], summary: "Scrap & rare parts" },
      { name: "The Favelas", kind: "residential", px: [912, 280] },
      { name: "The Spill", kind: "danger", px: [1172, 350], summary: "Contaminated zone" },
      { name: "The Stacks", kind: "residential", px: [558, 430] },
      { name: "Dogtown Market", kind: "market", px: [935, 465] },
      { name: "Ripper Row", kind: "market", px: [1178, 505], summary: "Black-market clinics" },
      { name: "Rust Belt", kind: "industrial", px: [398, 580] },
      { name: "The Pit", kind: "entertainment", px: [592, 630], summary: "Underground fights" },
      { name: "Dogtown Center", kind: "district", px: [808, 612] },
      { name: "Chop Shop Alley", kind: "market", px: [965, 612] },
      { name: "The Razor Blocks", kind: "district", px: [1178, 640] },
      { name: "The Boneyard", kind: "industrial", px: [485, 740] },
      { name: "Relay Tower", kind: "landmark", px: [895, 790], summary: "Comms & signal" },
      { name: "The Trenches", kind: "district", px: [1108, 765] },
      { name: "The WCA Bridge", kind: "exit", px: [1420, 480], summary: "Single access out, to the Working Class Area", linkSlug: "neon-city-wca" },
      { name: "The Wastelands", kind: "danger", px: [925, 75], summary: "Ruins beyond the wall" },
    ],
    territories: [],
  },
];

/**
 * Pins the first release shipped for the five WCA gang zones. Territories replaced them; an untouched one is
 * removed when a map is brought up to date.
 */
export const RETIRED_TERRITORY_PINS: Record<string, string[]> = {
  "neon-city-wca": ["MS-1337 Territory", "Chimer Bloods Territory", "Chromatic East Dragons Territory", "Metal Wings Territory", "VVZ Territory"],
};
/** Current content version of the built-in maps. */
export const MAP_SEED_VERSION = 3;

/**
 * The WCA artwork shipped until version 2, and where its labels and borders were. A map still showing it is moved to
 * the new artwork: what sits where we put it goes to its new place, what the DM placed is carried along by `carryOver`.
 */
export const PREVIOUS_WCA = {
  slug: "neon-city-wca",
  imageUrl: "/maps/neon-city-wca.jpg",
  width: 1536,
  height: 1024,
  renamed: { "Waste Recycling": "Recycling" } as Record<string, string>,
  locations: {
    "Río Alto Favelas": [372, 246],
    "Los Puentes District": [497, 260],
    "Barrio 1337": [477, 368],
    "The Pit": [786, 136],
    "Bloodworks": [820, 195],
    "Chimer Row": [650, 330],
    "Meatyard": [786, 322],
    "Kaijin District": [1003, 212],
    "Silkline": [1152, 336],
    "Neon Lotus": [1061, 375],
    "Dragon Gate": [935, 395],
    "Ironhill": [333, 460],
    "Whitecliff": [405, 543],
    "Steelworks": [318, 612],
    "Hangar 7": [332, 678],
    "Volgraad District": [935, 503],
    "Kalinin Blocks": [900, 570],
    "Red Square": [915, 638],
    "Vostok Industries": [1075, 632],
    "WCA Central Hub": [735, 480],
    "Workers' Plaza": [562, 460],
    "Union District": [581, 555],
    "WCA Station": [622, 610],
    "Transit Yard": [762, 614],
    "WCA Industrial Belt": [660, 790],
    "The Yards": [800, 727],
    "Refinery Complex": [1051, 780],
    "Power Plant α": [312, 795],
    "Water Treatment": [430, 838],
    "Waste Recycling": [517, 883],
    "WCA Port": [1085, 908],
    "The Wastelands": [180, 880],
    "To Dogtown": [500, 72],
    "Neon City Central Bridge": [1145, 62],
  } as Record<string, [number, number]>,
  territories: {
    [MS]: [[235, 215], [330, 195], [450, 205], [545, 215], [575, 260], [560, 330], [545, 385], [470, 400], [400, 400], [300, 385], [240, 350], [215, 290]],
    [CB]: [[590, 170], [700, 110], [840, 105], [870, 170], [860, 250], [850, 340], [800, 385], [700, 390], [610, 370], [585, 300], [575, 235]],
    [CED]: [[880, 170], [960, 150], [1060, 160], [1130, 220], [1210, 290], [1215, 370], [1140, 420], [1010, 430], [900, 420], [860, 360], [865, 250]],
    [MW]: [[60, 470], [150, 420], [260, 405], [400, 415], [445, 470], [480, 540], [450, 610], [400, 690], [300, 720], [180, 700], [90, 640], [50, 560]],
    [VVZ]: [[830, 470], [900, 450], [1010, 445], [1130, 450], [1195, 520], [1190, 600], [1130, 665], [1000, 690], [880, 690], [815, 620], [810, 530]],
  } as Record<string, [number, number][]>,
};

/**
 * Where a spot on the previous WCA artwork (in percent) is on the current one. Every label exists on both, so a spot
 * moves the way the labels around it moved, the nearest counting most.
 */
export function carryOver(x: number, y: number): [number, number] {
  const now = DEFAULT_MAPS.find((m) => m.slug === PREVIOUS_WCA.slug)!;
  let sum = 0;
  let dx = 0;
  let dy = 0;
  for (const [name, [px, py]] of Object.entries(PREVIOUS_WCA.locations)) {
    const l = now.locations.find((q) => q.name === (PREVIOUS_WCA.renamed[name] ?? name));
    if (!l) continue;
    const ax = (px / PREVIOUS_WCA.width) * 100;
    const ay = (py / PREVIOUS_WCA.height) * 100;
    const w = 1 / (((x - ax) ** 2 + (y - ay) ** 2) ** 1.5 + 0.01);
    sum += w;
    dx += w * ((l.px[0] / now.width) * 100 - ax);
    dy += w * ((l.px[1] / now.height) * 100 - ay);
  }
  const fit = (n: number) => Math.min(100, Math.max(0, n));
  return [fit(x + dx / sum), fit(y + dy / sum)];
}
