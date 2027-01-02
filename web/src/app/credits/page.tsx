import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { CountSwitch } from "@/components/Questions";
import { Autograph } from "@/components/Signature";
import { Card, Shell } from "@/components/ui";

export const metadata: Metadata = { title: "Credits · Myth Marathon" };

const REPO = "https://github.com/elknhns/myth-marathon";

function Credit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="font-title text-lg">{title}</h2>
      <div className="text-sm leading-relaxed font-semibold">{children}</div>
    </section>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="font-extrabold text-accent underline">
      {children}
    </a>
  );
}

export default function Page() {
  return (
    <Shell>
      <Card className="flex flex-col gap-5">
        <h1 className="font-title text-2xl">Credits</h1>
        <Credit title="Made by">
          <a href="https://elkana-widersen.vercel.app" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 font-extrabold text-accent underline">
            <Autograph className="text-ink" /> See my other work
          </a>
        </Credit>
        <Credit title="Art and code">
          The racers were drawn with Figma’s AI image tool, then cleaned up, recoloured and framed. The code was written together with Claude, an AI assistant. The music and sounds are
          generated in your browser.
        </Credit>
        <Credit title="Inspired by">
          The board game <i>Magical Athlete</i>: drafting racers with powers and picking one in secret for each race. Myth Marathon isn’t affiliated with that game or its publishers.
        </Credit>
        <Credit title="The racers">They come from mythology, folklore and old stories from around the world, drawn with a wink and with love for the originals.</Credit>
        <Credit title="Fonts">Titan One, Grandstander and Nunito, all under the SIL Open Font License.</Credit>
        <Credit title="Your privacy">
          There are no accounts, ads or trackers. To see which racers are too strong, the game keeps match results, without names or IP addresses. Your browser remembers your name, seat and
          settings for you. Only if you agree, it also makes up a random number that goes with your matches, to count how many people play and come back. Switch it off and your browser
          forgets the number.
          <Suspense fallback={<div className="mt-2 h-11" />}>
            <CountSwitch />
          </Suspense>
        </Credit>
        <Credit title="Say something">
          Found a bug, or is a racer unfair? <Out href={`${REPO}/issues`}>Tell me on GitHub</Out>. The <Out href={REPO}>source code</Out> is there too.
        </Credit>
        <Link href="/" className="btn bg-accent text-white">
          Back to start
        </Link>
      </Card>
    </Shell>
  );
}
