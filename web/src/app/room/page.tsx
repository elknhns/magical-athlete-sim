import { Suspense } from "react";
import { RoomScreen, RoomFallback } from "@/components/RoomScreen";

// The room code is a query param (/room?code=ABCD) rather than a path
// segment so the site can be a static export served from S3.
export default function Page() {
  return (
    <Suspense fallback={<RoomFallback />}>
      <RoomScreen />
    </Suspense>
  );
}
