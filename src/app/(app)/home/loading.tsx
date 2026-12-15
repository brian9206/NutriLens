import { Skeleton } from "@/components/ui/misc";

export default function Loading() {
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="flex h-12 items-center justify-between border-b border-hairline px-4 md:px-6">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="size-8 rounded-md" />
      </div>
      <div className="border-b border-hairline px-5 py-4 md:px-7">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-2 h-7 w-56" />
      </div>
      <div className="grid md:grid-cols-[minmax(0,1fr)_280px] lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <aside className="order-1 border-b border-hairline bg-panel md:order-2 md:border-b-0 md:border-l">
          <div className="border-b border-hairline px-5 py-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="mt-4 h-9 w-32" />
            <Skeleton className="mt-4 h-1.5 w-full" />
            <Skeleton className="mt-4 h-8 w-full" />
          </div>
          <div className="border-b border-hairline px-5 py-4">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="mt-3 h-9 w-full" />
          </div>
          <div className="px-5 py-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="mt-3 h-3 w-full" />
          </div>
        </aside>
        <div className="order-2 px-5 py-5 md:px-7 md:order-1">
          <Skeleton className="h-5 w-40" />
          <div className="mt-4 space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
