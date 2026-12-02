/**
 * The built-in city maps (Neon City WCA and Dogtown) and the locations painted on them. Every campaign receives
 * them the first time its maps are read; from then on they are the DM's to edit.
 */
import type { MapLocationKind, MapTerritoryColor } from "@neom/shared";

export interface DefaultLocation {
  name: string;
  kind: MapLocationKind;
  /** Pixel position on the 1536 × 1024 artwork; stored as a percentage. */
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
    imageUrl: "/maps/neon-city-wca.jpg",
    width: 1536,
    height: 1024,
    locations: [
      { name: "Río Alto Favelas", kind: "residential", px: [372, 246], controlledBy: MS },
      { name: "Los Puentes District", kind: "district", px: [497, 260], controlledBy: MS },
      { name: "Barrio 1337", kind: "district", px: [477, 368], controlledBy: MS },
      { name: "The Pit", kind: "entertainment", px: [786, 136], controlledBy: CB, summary: "Fight clubs · Underground fights · Betting" },
      { name: "Bloodworks", kind: "market", px: [820, 195], controlledBy: CB, summary: "Augments" },
      { name: "Chimer Row", kind: "district", px: [650, 330], controlledBy: CB },
      { name: "Meatyard", kind: "industrial", px: [786, 322], controlledBy: CB, summary: "Processing" },
      { name: "Kaijin District", kind: "district", px: [1003, 212], controlledBy: CED },
      { name: "Silkline", kind: "market", px: [1152, 336], controlledBy: CED, summary: "Trade" },
      { name: "Neon Lotus", kind: "entertainment", px: [1061, 375], controlledBy: CED, summary: "Nightlife · Entertainment · High traffic" },
      { name: "Dragon Gate", kind: "landmark", px: [935, 395], controlledBy: CED },
      { name: "Ironhill", kind: "residential", px: [333, 460], controlledBy: MW, summary: "Residential" },
      { name: "Whitecliff", kind: "district", px: [405, 543], controlledBy: MW, summary: "Boulevard" },
      { name: "Steelworks", kind: "industrial", px: [318, 612], controlledBy: MW, summary: "Factories" },
      { name: "Hangar 7", kind: "industrial", px: [332, 678], controlledBy: MW, summary: "Maintenance" },
      { name: "Volgraad District", kind: "district", px: [935, 503], controlledBy: VVZ },
      { name: "Kalinin Blocks", kind: "residential", px: [900, 570], controlledBy: VVZ, summary: "Housing" },
      { name: "Red Square", kind: "market", px: [915, 638], controlledBy: VVZ, summary: "Market" },
      { name: "Vostok Industries", kind: "industrial", px: [1075, 632], controlledBy: VVZ },
      { name: "WCA Central Hub", kind: "landmark", px: [735, 480], controlledBy: "Neutral", summary: "Commerce · Transit · Neutral" },
      { name: "Workers' Plaza", kind: "landmark", px: [562, 460] },
      { name: "Union District", kind: "district", px: [581, 555], summary: "Worker HQ · Events · Protests" },
      { name: "WCA Station", kind: "transit", px: [622, 610], summary: "Metro · Inter-district travel" },
      { name: "Transit Yard", kind: "transit", px: [762, 614] },
      { name: "WCA Industrial Belt", kind: "industrial", px: [660, 790] },
      { name: "The Yards", kind: "industrial", px: [800, 727], summary: "Containers · Storage · Trade" },
      { name: "Refinery Complex", kind: "industrial", px: [1051, 780], summary: "Fuel · Chems · Corp contracts" },
      { name: "Power Plant α", kind: "industrial", px: [312, 795], summary: "Main power grid (WCA)" },
      { name: "Water Treatment", kind: "industrial", px: [430, 838] },
      { name: "Waste Recycling", kind: "industrial", px: [517, 883] },
      { name: "WCA Port", kind: "transit", px: [1085, 908], summary: "Cargo only" },
      { name: "The Wastelands", kind: "danger", px: [180, 880], summary: "Restricted" },
      { name: "To Dogtown", kind: "exit", px: [500, 72], summary: "Bridge to the scrap district", linkSlug: "dogtown" },
      { name: "Neon City Central Bridge", kind: "exit", px: [1145, 62], summary: "To NFC" },
    ],
    territories: [
      { name: MS, color: "crimson", controlPercent: 18, summary: "Weapons · Smuggling · Street power", px: [[235, 215], [330, 195], [450, 205], [545, 215], [575, 260], [560, 330], [545, 385], [470, 400], [400, 400], [300, 385], [240, 350], [215, 290]] },
      { name: CB, color: "magenta", controlPercent: 22, summary: "Augments · Combat · Shimmer", px: [[590, 170], [700, 110], [840, 105], [870, 170], [860, 250], [850, 340], [800, 385], [700, 390], [610, 370], [585, 300], [575, 235]] },
      { name: CED, color: "amber", controlPercent: 20, summary: "Trade · Tech · Entertainment", px: [[880, 170], [960, 150], [1060, 160], [1130, 220], [1210, 290], [1215, 370], [1140, 420], [1010, 430], [900, 420], [860, 360], [865, 250]] },
      { name: MW, color: "blue", controlPercent: 17, summary: "Security · Militias · Industry", px: [[60, 470], [150, 420], [260, 405], [400, 415], [445, 470], [480, 540], [450, 610], [400, 690], [300, 720], [180, 700], [90, 640], [50, 560]] },
      { name: VVZ, color: "lime", controlPercent: 15, summary: "Logistics · Heavy industry · Soldiers", px: [[830, 470], [900, 450], [1010, 445], [1130, 450], [1195, 520], [1190, 600], [1130, 665], [1000, 690], [880, 690], [815, 620], [810, 530]] },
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
export const MAP_SEED_VERSION = 2;
