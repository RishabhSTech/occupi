import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function Loading() {
  return (
    <div className="oc-theme oc-app min-h-screen">
      <div className="mx-auto max-w-6xl p-4 sm:p-6">
        <PageSkeleton />
      </div>
    </div>
  );
}
