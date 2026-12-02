import { CityMaps } from "@/components/maps/CityMaps";
import { useDm } from "./DmShell";

/** DM//CONTROL → Maps: the city maps with their clickable locations, editable in place. */
export function MapsPage() {
  const { campaign } = useDm();
  return <CityMaps campaignId={campaign.id} isDm />;
}
