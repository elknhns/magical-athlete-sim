import type { Metadata } from "next";
import Link from "next/link";
import { Rules } from "@/components/Rules";
import { Card, Shell } from "@/components/ui";

export const metadata: Metadata = { title: "How to play · Myth Marathon" };

export default function Page() {
  return (
    <Shell>
      <Card className="flex flex-col gap-4">
        <h1 className="font-title text-2xl">How to play</h1>
        <Rules />
        <Link href="/" className="btn bg-accent text-white">
          Back to start
        </Link>
      </Card>
    </Shell>
  );
}
