import { Link } from "react-router-dom";
import { useMaps } from "@/api/hooks";
import { Icon } from "@/components/ui";

/** "On the map" chips for an encyclopedia entry or a mission: every location linked to it, each opening the map on its pin. */
export function OnTheMap({ campaignId, entryId, missionId, href }: { campaignId: string; entryId?: string; missionId?: string; href: (locationId: string) => string }) {
  const maps = useMaps(campaignId);
  const places = (maps.data ?? []).flatMap((m) => m.locations.filter((l) => (entryId ? l.entryIds.includes(entryId) : missionId ? l.missionIds.includes(missionId) : false)).map((l) => ({ ...l, mapName: m.name })));
  if (places.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs" data-testid="on-the-map">
      <span className="text-dim">On the map:</span>
      {places.map((l) => (
        <Link key={l.id} to={href(l.id)} className="inline-flex items-center gap-1 border border-line-2 px-1.5 py-0.5 text-[0.7rem] text-text hover:border-cyan hover:text-cyan" title={l.mapName}>
          <Icon name="map-pin" size={11} className="text-cyan" />
          {l.name}
        </Link>
      ))}
    </div>
  );
}
