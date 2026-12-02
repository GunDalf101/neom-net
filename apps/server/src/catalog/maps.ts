/**
 * The built-in city maps (Neon City WCA and Dogtown) and the locations painted on them. Every campaign receives
 * them the first time its maps are read; from then on they are the DM's to edit.
 */
import type { MapLocationKind } from "@neom/shared";

export interface DefaultLocation {
  name: string;
  kind: MapLocationKind;
  /** Pixel position on the 1536 × 1024 artwork; stored as a percentage. */
  px: [number, number];
  summary?: string;
  controlledBy?: string;
  description?: string;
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
      { name: "MS-1337 Territory", kind: "territory", px: [375, 312], controlledBy: MS, summary: "Weapons · Smuggling · Street power", description: "Controls roughly 18% of the WCA." },
      { name: "Río Alto Favelas", kind: "residential", px: [372, 246], controlledBy: MS },
      { name: "Los Puentes District", kind: "district", px: [497, 260], controlledBy: MS },
      { name: "Barrio 1337", kind: "district", px: [477, 368], controlledBy: MS },
      { name: "Chimer Bloods Territory", kind: "territory", px: [690, 222], controlledBy: CB, summary: "Augments · Combat · Shimmer", description: "Controls roughly 22% of the WCA, the largest share." },
      { name: "The Pit", kind: "entertainment", px: [786, 136], controlledBy: CB, summary: "Fight clubs · Underground fights · Betting" },
      { name: "Bloodworks", kind: "market", px: [820, 195], controlledBy: CB, summary: "Augments" },
      { name: "Chimer Row", kind: "district", px: [650, 330], controlledBy: CB },
      { name: "Meatyard", kind: "industrial", px: [786, 322], controlledBy: CB, summary: "Processing" },
      { name: "Chromatic East Dragons Territory", kind: "territory", px: [1040, 285], controlledBy: CED, summary: "Trade · Tech · Entertainment", description: "Controls roughly 20% of the WCA." },
      { name: "Kaijin District", kind: "district", px: [1003, 212], controlledBy: CED },
      { name: "Silkline", kind: "market", px: [1152, 336], controlledBy: CED, summary: "Trade" },
      { name: "Neon Lotus", kind: "entertainment", px: [1061, 375], controlledBy: CED, summary: "Nightlife · Entertainment · High traffic" },
      { name: "Dragon Gate", kind: "landmark", px: [935, 395], controlledBy: CED },
      { name: "Metal Wings Territory", kind: "territory", px: [255, 525], controlledBy: MW, summary: "Security · Militias · Industry", description: "Controls roughly 17% of the WCA." },
      { name: "Ironhill", kind: "residential", px: [333, 460], controlledBy: MW, summary: "Residential" },
      { name: "Whitecliff", kind: "district", px: [405, 543], controlledBy: MW, summary: "Boulevard" },
      { name: "Steelworks", kind: "industrial", px: [318, 612], controlledBy: MW, summary: "Factories" },
      { name: "Hangar 7", kind: "industrial", px: [332, 678], controlledBy: MW, summary: "Maintenance" },
      { name: "VVZ Territory", kind: "territory", px: [1075, 553], controlledBy: VVZ, summary: "Logistics · Heavy industry · Soldiers", description: "Controls roughly 15% of the WCA." },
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
      { name: "To Dogtown", kind: "exit", px: [500, 72], summary: "Bridge to the scrap district" },
      { name: "Neon City Central Bridge", kind: "exit", px: [1145, 62], summary: "To NFC" },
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
      { name: "The WCA Bridge", kind: "exit", px: [1420, 480], summary: "Single access out, to the Working Class Area" },
      { name: "The Wastelands", kind: "danger", px: [925, 75], summary: "Ruins beyond the wall" },
    ],
  },
];
