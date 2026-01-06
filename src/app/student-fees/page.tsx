import { Suspense } from "react";
import StudentFeesClient from "./StudentFeesClient";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6">Loading student fees…</div>}>
      <StudentFeesClient />
    </Suspense>
  );
}
