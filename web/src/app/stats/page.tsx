import type { Metadata } from "next";
import { Suspense } from "react";
import { Stats } from "@/components/Stats";
import { Card, Page } from "@/components/ui";

export const metadata: Metadata = { title: "Stats · Myth Marathon", robots: { index: false } };

export default function StatsPage() {
  return (
    <Page className="max-w-4xl">
      <Suspense fallback={<Card className="h-80 animate-pulse" />}>
        <Stats />
      </Suspense>
    </Page>
  );
}
