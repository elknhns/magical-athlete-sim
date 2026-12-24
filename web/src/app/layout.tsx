import type { Metadata } from "next";
import { Grandstander, Lilita_One, Nunito, Titan_One } from "next/font/google";
import "./globals.css";

const display = Lilita_One({ variable: "--font-display", subsets: ["latin"], weight: "400" });
const body = Nunito({ variable: "--font-body", subsets: ["latin"] });
// The lettering on the racer cards and avatars.
const title = Titan_One({ variable: "--font-title", subsets: ["latin"], weight: "400" });
const card = Grandstander({ variable: "--font-card", subsets: ["latin"], weight: "800" });

export const metadata: Metadata = {
  title: "Myth Marathon",
  description: "A wacky online race between creatures of myth and folklore.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${title.variable} ${card.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
