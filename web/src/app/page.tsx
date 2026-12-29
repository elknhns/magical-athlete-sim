import { Suspense } from "react";
import { Home, HomeFallback } from "@/components/Home";
import { SoundButton } from "@/components/Sound";
import { Shell } from "@/components/ui";

export default function Page() {
  return (
    <Shell>
      <SoundButton className="fixed right-4 bottom-5 z-10 sm:top-[calc(var(--news)+1rem)] sm:bottom-auto" />
      <Suspense fallback={<HomeFallback />}>
        <Home />
      </Suspense>
    </Shell>
  );
}
