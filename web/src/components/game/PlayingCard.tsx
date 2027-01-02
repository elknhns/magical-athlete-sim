import { useId, type CSSProperties } from "react";
import type { Racer } from "@/lib/protocol";
import { BOOK, CARD, FRAME, HAMMER, KAWUNG, RACER_ART, SET_SIZE, WREATH } from "@/lib/racerArt";
import { RacerFace } from "./RacerFace";

/**
 * A racer's illustrated card, as wide as its box. The art and frame come
 * from art/cards; the words come from the server, so the card always states
 * the rules in play.
 */
export function PlayingCard({ racer }: { racer: Racer }) {
  const clip = useId();
  const art = RACER_ART[racer.id];

  if (!art) {
    return (
      <article className="flex flex-col items-center gap-3 rounded-3xl border-4 border-[#141414] bg-white p-6 text-center text-[#141414]">
        <RacerFace racer={racer} className="text-7xl" />
        <h3 className="font-title text-2xl">{racer.name}</h3>
        <p className="font-semibold">{racer.text}</p>
      </article>
    );
  }

  const { line, band } = CARD;
  const rings = (d: string, id: string) => (
    <g clipPath={`url(#${id})`} fill="none" strokeLinejoin="round">
      <path d={d} stroke="#141414" strokeWidth={2 * (2 * line + band)} />
      <path d={d} stroke={art.accent} strokeWidth={2 * (line + band)} />
      <path d={d} stroke="#141414" strokeWidth={2 * line} />
    </g>
  );

  return (
    <article className="playing-card" style={{ "--frame": art.frame, "--inner": art.inner, "--text": art.text, "--ability": art.ability } as CSSProperties}>
      <svg viewBox={`0 0 ${CARD.width} ${CARD.height}`} aria-hidden>
        <defs>
          <clipPath id={`${clip}a`}>
            <path d={FRAME.art} />
          </clipPath>
          <clipPath id={`${clip}b`}>
            <path d={FRAME.box} />
          </clipPath>
        </defs>
        <path d={FRAME.outer} fill="#141414" />
        <path d={FRAME.band} fill={art.frame} />
        <path d={FRAME.line} fill="#141414" />
        <path d={FRAME.inner} fill={art.inner} />
        <g clipPath={`url(#${clip}a)`}>
          <path d={FRAME.art} fill={art.sky} />
          <image href={`/racers/${racer.id}.jpg`} x={art.x} y={art.y} width={art.width} height={art.height} />
        </g>
        <path d={FRAME.box} fill="#fffdf2" />
        {rings(FRAME.art, `${clip}a`)}
        {rings(FRAME.box, `${clip}b`)}
      </svg>
      <div className="playing-card-words">
        <h3 className={racer.name.length > 14 ? "long" : ""}>{racer.name}</h3>
        <div className="box">
          <p className={racer.text.length > 110 ? "small" : ""}>{racer.text}</p>
          <div className={`ability ${racer.title.length > 16 ? "long" : ""}`}>{racer.title}</div>
          <div className="number" aria-label={`Card ${art.no} of ${SET_SIZE[art.pack]}`}>
            {art.pack === "base" ? (
              <svg viewBox="-1 0 26 24" fill={art.inner} aria-hidden>
                <path d={WREATH.stems} fill="none" stroke={art.inner} strokeWidth={1.6} />
                {WREATH.leaves.map((t) => (
                  <path key={t} d={WREATH.leaf} transform={t} />
                ))}
              </svg>
            ) : art.pack === "norse" ? (
              <svg viewBox="1 1 22 22" fill={art.inner} aria-hidden>
                <path d={HAMMER} />
              </svg>
            ) : art.pack === "tales" ? (
              <svg viewBox="1 1 22 22" fill={art.inner} aria-hidden>
                {BOOK.map((page) => (
                  <path key={page} d={page} />
                ))}
              </svg>
            ) : (
              <svg viewBox="1 1 22 22" fill={art.inner} aria-hidden>
                {KAWUNG.turns.map((turn) => (
                  <path key={turn} d={KAWUNG.petal} transform={`rotate(${turn} 12 12)`} />
                ))}
              </svg>
            )}
            {art.no}/{SET_SIZE[art.pack]}
          </div>
        </div>
      </div>
    </article>
  );
}
