import { Skeleton } from "@/components/ui/misc";

export default function Loading() {
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="flex h-12 items-center justify-between border-b border-hairline px-4 md:px-6">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-7 w-24" />
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="border-b border-hairline lg:border-b-0 lg:border-r">
          <div className="border-b border-hairline px-5 py-4 md:px-7">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="mt-2 h-7 w-56" />
          </div>
          <div className="border-b border-hairline px-5 py-5 md:px-7">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-4 h-44 w-full" />
          </div>
          <div className="space-y-3 px-5 py-5 md:px-7">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
        <div className="bg-panel">
          <div className="border-b border-hairline px-5 py-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-9 w-32" />
            <Skeleton className="mt-4 h-1.5 w-full" />
            <Skeleton className="mt-4 h-8 w-full" />
          </div>
          <div className="border-b border-hairline px-5 py-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-9 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
