import type { Metadata } from "next";
import { Suspense } from "react";
import { Simulate } from "@/components/Simulate";
import { Card, Page } from "@/components/ui";

export const metadata: Metadata = { title: "Simulate a match · Myth Marathon" };

export default function SimulatePage() {
  return (
    <Page>
      <Suspense fallback={<Card className="h-80 animate-pulse" />}>
        <Simulate />
      </Suspense>
    </Page>
  );
}
