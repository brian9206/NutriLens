import { Skeleton } from "@/components/ui/misc";
export default function Loading() {
  return <div className="page-shell">
    <Skeleton className="h-8 w-32" />
    <Skeleton className="mt-5 h-12 w-full" />
    <Skeleton className="mt-4 h-56 w-full" />
    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-24" />)}
    </div>
    <Skeleton className="mt-4 h-32 w-full" />
  </div>;
}
