import { Suspense } from "react";
import { RoomScreen, RoomFallback } from "@/components/RoomScreen";
import { Shell } from "@/components/ui";

// The room code is a query param (/room?code=ABCD) rather than a path
// segment so the site can be a static export served from S3.
export default function Page() {
  return (
    <Shell>
      <Suspense fallback={<RoomFallback />}>
        <RoomScreen />
      </Suspense>
    </Shell>
  );
}
