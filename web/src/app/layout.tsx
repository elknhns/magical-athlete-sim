import type { Metadata } from "next";
import { Grandstander, Nunito, Titan_One } from "next/font/google";
import { News } from "@/components/News";
import { SoundRoot } from "@/components/Sound";
import "./globals.css";

const body = Nunito({ variable: "--font-body", subsets: ["latin"] });
// Headings, numbers and the lettering on the racer cards.
const title = Titan_One({ variable: "--font-title", subsets: ["latin"], weight: "400" });
const card = Grandstander({ variable: "--font-card", subsets: ["latin"], weight: "800" });

export const metadata: Metadata = {
  metadataBase: new URL("https://myth-marathon.fly.dev"),
  title: "Myth Marathon",
  description: "Draft legends, roll dice, cheat a little. A free online racing game for 2 to 5 friends, or you against bots.",
  // Link previews show opengraph-image.jpg, made by scripts/share-image.mjs.
  openGraph: { type: "website", siteName: "Myth Marathon" },
  twitter: { card: "summary_large_image" },
};

// Draws the lot for the background (globals.css) before the first paint. The
// pages are static files, so the server can't; "meadow" needs no style of its own.
const DRAW_SCENE = `document.documentElement.dataset.scene=["meadow","ruins","crossing","temple","beanstalk","fairy","city","meru"][Math.floor(Math.random()*8)]`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable} ${title.variable} ${card.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <script dangerouslySetInnerHTML={{ __html: DRAW_SCENE }} />
        <News />
        {/* Screens place things by the top of this box, so below the news. */}
        <div className="relative flex flex-1 flex-col">{children}</div>
        <SoundRoot />
      </body>
    </html>
  );
}
