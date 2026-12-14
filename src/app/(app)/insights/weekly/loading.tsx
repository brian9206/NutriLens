import { Skeleton } from "@/components/ui/misc";
export default function Loading() {
  return <div className="page-shell"><Skeleton className="h-8 w-32" /><Skeleton className="mt-5 h-12 w-full" /><Skeleton className="mt-4 h-56 w-full" /><Skeleton className="mt-4 h-24 w-full" /></div>;
}
