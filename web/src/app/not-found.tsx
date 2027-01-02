import type { Metadata } from "next";
import Link from "next/link";
import { Card, Shell } from "@/components/ui";

export const metadata: Metadata = { title: "Off the track · Myth Marathon" };

export default function NotFound() {
  return (
    <Shell>
      <Card className="flex flex-col gap-4 text-center">
        <h1 className="font-title text-2xl">Off the track!</h1>
        <p className="font-semibold">There’s no page here. Check the link, or head back to the start.</p>
        <Link href="/" className="btn bg-accent text-white">
          Back to start
        </Link>
      </Card>
    </Shell>
  );
}
