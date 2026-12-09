import { Suspense } from "react";
import { Home, HomeFallback } from "@/components/Home";
import { Shell } from "@/components/ui";

export default function Page() {
  return (
    <Shell>
      <Suspense fallback={<HomeFallback />}>
        <Home />
      </Suspense>
    </Shell>
  );
}
