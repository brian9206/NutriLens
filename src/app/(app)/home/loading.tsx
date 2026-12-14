import { Skeleton } from "@/components/ui/misc";
export default function Loading() {
  return <div className="page-shell">
    <Skeleton className="h-8 w-40" />
    <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-12">
      <Skeleton className="h-52 lg:col-span-7" />
      <Skeleton className="h-52 lg:col-span-5" />
    </div>
    <div className="mt-5 grid gap-4 md:grid-cols-2">
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
    </div>
    <Skeleton className="mt-5 h-24" />
  </div>;
}
