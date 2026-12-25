import { MapTerritoryInputSchema } from "@neom/shared";
import { describe, expect, it } from "vitest";
import { carryOver, DEFAULT_MAPS, PREVIOUS_WCA } from "./maps.js";

const wca = DEFAULT_MAPS.find((m) => m.slug === "neon-city-wca")!;
const spot = (name: string) => {
  const l = wca.locations.find((q) => q.name === name)!;
  return [(l.px[0] / wca.width) * 100, (l.px[1] / wca.height) * 100] as const;
};

describe("built-in maps", () => {
  it("keep every pin and corner on the artwork, within what the API accepts", () => {
    for (const m of DEFAULT_MAPS) {
      for (const [x, y] of [...m.locations.map((l) => l.px), ...m.territories.flatMap((t) => t.px)]) expect(x >= 0 && x <= m.width && y >= 0 && y <= m.height).toBe(true);
      for (const t of m.territories) expect(MapTerritoryInputSchema.safeParse({ name: t.name, points: t.px.map(([x, y]) => [(x / m.width) * 100, (y / m.height) * 100]) }).success, t.name).toBe(true);
    }
  });
});

describe("carryOver", () => {
  it("lands on a label's new place when the spot was on its old one", () => {
    const [px, py] = PREVIOUS_WCA.locations["WCA Central Hub"]!;
    const [x, y] = carryOver((px / 1536) * 100, (py / 1024) * 100);
    const [hx, hy] = spot("WCA Central Hub");
    expect(Math.hypot(x - hx, y - hy)).toBeLessThan(0.3);
  });
  it("keeps a DM's pin beside the place it stood next to, and on the map", () => {
    const [px, py] = PREVIOUS_WCA.locations["Red Square"]!;
    const [x, y] = carryOver((px / 1536) * 100 + 1, (py / 1024) * 100 + 1);
    const [rx, ry] = spot("Red Square");
    expect(Math.hypot(x - rx, y - ry)).toBeLessThan(3);
    for (const [cx, cy] of [[0, 0], [100, 100], [100, 0], [0, 100]] as const) for (const n of carryOver(cx, cy)) expect(n >= 0 && n <= 100).toBe(true);
  });
});
