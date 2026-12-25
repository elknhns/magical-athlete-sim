import type { RoomView } from "@/lib/protocol";
import type { Lookup } from "@/lib/names";
import { seatColor } from "@/lib/seats";

/** The match so far: every player's points for places, race by race, and for laurels. */
export function Standings({ room, l, caption, hideLast = false }: { room: RoomView; l: Lookup; caption: string; /** Leave out the race whose end is still playing. */ hideLast?: boolean }) {
  const match = room.match!;
  const results = hideLast ? match.results.slice(0, -1) : match.results;
  const rows = match.players
    .map((p) => {
      const mine = results.flatMap((r) => r.placings.filter((x) => x.playerId === p.id));
      const places = mine.map((x) => x.points);
      const laurels = mine.reduce((sum, x) => sum + (x.laurels ?? 0), 0);
      const total = places.reduce((a, b) => a + b, laurels);
      return { id: p.id, places, laurels, total, wins: mine.filter((x) => x.place === 1).length };
    })
    .sort((a, b) => b.total - a.total || b.wins - a.wins);
  return (
    <table className="w-full border-collapse text-right text-sm font-bold tabular-nums">
      <caption className="px-1.5 pb-1 text-left font-title text-lg">{caption}</caption>
      <thead className="text-[11px] font-black tracking-wide text-muted uppercase">
        <tr>
          <th scope="col" className="px-1.5 py-1 text-left">
            Player
          </th>
          <th scope="col" className="px-1.5">
            Places
          </th>
          <th scope="col" className="px-1.5">
            Laurels
          </th>
          <th scope="col" className="px-1.5">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className={`border-t-2 border-lilac ${r.id === room.youId ? "bg-cream" : ""}`}>
            <th scope="row" className="px-1.5 py-1.5 text-left font-extrabold">
              <span className="flex items-center gap-2 whitespace-nowrap">
                <span aria-hidden className="size-5 shrink-0 rounded-full border-[2.5px] border-ink" style={{ background: seatColor(match, r.id).color }} />
                {l.player(r.id)}
              </span>
            </th>
            <td className="px-1.5 whitespace-nowrap">{r.places.length ? r.places.join("+") : "–"}</td>
            <td className="px-1.5">{r.laurels}</td>
            <td className="px-1.5 font-title text-lg font-normal">{r.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
