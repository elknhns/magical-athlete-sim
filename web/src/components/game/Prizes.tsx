import { ordinal } from "@/lib/names";
import type { MatchView } from "@/lib/protocol";
import { prizesOf } from "@/lib/seats";

/** What finishing pays in a race. Later races pay more. */
export function Prizes({ match, race, className = "" }: { match: MatchView; race: number; className?: string }) {
  const prizes = prizesOf(match, race, race === match.race ? match.runners : []);
  if (!prizes) return null;
  return (
    <ul aria-label={`Points in race ${race}`} className={`flex gap-2 text-sm font-extrabold text-ink ${className}`}>
      {prizes.map((points, i) => (
        <li key={i} className={`rounded-full border-2 border-ink px-3 py-0.5 ${i ? "bg-[#d9ccf2]" : "bg-gold"}`}>
          {ordinal(i + 1)} +{points}
        </li>
      ))}
    </ul>
  );
}
