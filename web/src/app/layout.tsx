import type { Metadata } from "next";
import { Grandstander, Nunito, Titan_One } from "next/font/google";
import { SoundRoot } from "@/components/Sound";
import "./globals.css";

const body = Nunito({ variable: "--font-body", subsets: ["latin"] });
// Headings, numbers and the lettering on the racer cards.
const title = Titan_One({ variable: "--font-title", subsets: ["latin"], weight: "400" });
const card = Grandstander({ variable: "--font-card", subsets: ["latin"], weight: "800" });

export const metadata: Metadata = {
  title: "Myth Marathon",
  description: "A wacky online race between creatures of myth and folklore.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${title.variable} ${card.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <SoundRoot />
      </body>
    </html>
  );
}
