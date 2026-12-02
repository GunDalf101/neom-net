import { CityMaps } from "@/components/maps/CityMaps";
import { useHud } from "./HudShell";

/** Character sheet → Map: players read the city maps; a DM looking at the sheet can edit them here too. */
export function MapPage() {
  const { campaign, isDm } = useHud();
  return <CityMaps campaignId={campaign.id} isDm={isDm} links={{ entry: (id) => `../encyclopedia?entry=${id}`, mission: (id) => `../missions?mission=${id}` }} />;
}
