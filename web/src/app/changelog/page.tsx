import type { Metadata } from "next";
import Link from "next/link";
import { Changelog } from "@/components/Changelog";
import { Card, Shell } from "@/components/ui";
import { CHANGELOG } from "@/lib/news";

export const metadata: Metadata = { title: "What’s new · Myth Marathon" };

export default function Page() {
  return (
    <Shell>
      <Card className="flex flex-col gap-4">
        <h1 className="font-title text-2xl">What’s new</h1>
        <Changelog entries={CHANGELOG} />
        <Link href="/" className="btn bg-accent text-white">
          Back to start
        </Link>
      </Card>
    </Shell>
  );
}
