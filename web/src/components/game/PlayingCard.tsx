import { useId, type CSSProperties } from "react";
import type { Racer } from "@/lib/protocol";
import { BOOK, CARD, FRAME, HAMMER, KAWUNG, RACER_ART, SET_SIZE, WREATH } from "@/lib/racerArt";
import { RacerFace } from "./RacerFace";

/** How much taller the words' box is on a roomy card, of the card's 391. */
const ROOM = 58;

/** The frame with its box that much taller, and the art that much shorter. */
const ROOMY = {
  ...FRAME,
  art: `M31 10.2H249A20.8 20.8 0 0 1 269.8 31V${303.3 - ROOM}A23.3 23.3 0 0 0 249 ${290.5 - ROOM}H31A23.3 23.3 0 0 0 10.2 ${303.3 - ROOM}V31A20.8 20.8 0 0 1 31 10.2Z`,
  box: `M31 ${293 - ROOM}H249A20.8 20.8 0 0 1 269.8 ${313.8 - ROOM}V360A20.8 20.8 0 0 1 249 380.8H31A20.8 20.8 0 0 1 10.2 360V${313.8 - ROOM}A20.8 20.8 0 0 1 31 ${293 - ROOM}Z`,
};

/** The largest letters that fit a roomy card's box, of the card's 280 across. */
const roomyLetters = (text: string) => (text.length <= 80 ? 18 : text.length <= 100 ? 17 : text.length <= 120 ? 15.5 : 14.5);

/**
 * A racer's illustrated card, as wide as its box. The art and frame come
 * from art/cards; the words come from the server, so the card always states
 * the rules in play. A roomy one has bigger words, to read it when it's small.
 */
export function PlayingCard({ racer, roomy }: { racer: Racer; roomy?: boolean }) {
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
  const frame = roomy ? ROOMY : FRAME;
  const rings = (d: string, id: string) => (
    <g clipPath={`url(#${id})`} fill="none" strokeLinejoin="round">
      <path d={d} stroke="#141414" strokeWidth={2 * (2 * line + band)} />
      <path d={d} stroke={art.accent} strokeWidth={2 * (line + band)} />
      <path d={d} stroke="#141414" strokeWidth={2 * line} />
    </g>
  );

  return (
    <article className={`playing-card ${roomy ? "roomy" : ""}`} style={{ "--frame": art.frame, "--inner": art.inner, "--text": art.text, "--ability": art.ability, "--room": ROOM, "--letters": roomyLetters(racer.text) } as CSSProperties}>
      <svg viewBox={`0 0 ${CARD.width} ${CARD.height}`} aria-hidden>
        <defs>
          <clipPath id={`${clip}a`}>
            <path d={frame.art} />
          </clipPath>
          <clipPath id={`${clip}b`}>
            <path d={frame.box} />
          </clipPath>
        </defs>
        <path d={frame.outer} fill="#141414" />
        <path d={frame.band} fill={art.frame} />
        <path d={frame.line} fill="#141414" />
        <path d={frame.inner} fill={art.inner} />
        <g clipPath={`url(#${clip}a)`}>
          <path d={frame.art} fill={art.sky} />
          <image href={`/racers/${racer.id}.jpg`} x={art.x} y={art.y} width={art.width} height={art.height} />
        </g>
        <path d={frame.box} fill="#fffdf2" />
        {rings(frame.art, `${clip}a`)}
        {rings(frame.box, `${clip}b`)}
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
