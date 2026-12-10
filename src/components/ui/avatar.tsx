import Image from "next/image";
import { initials, cn } from "@/lib/utils";

export function Avatar({
  name,
  src,
  className,
}: {
  name?: string | null;
  src?: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-800 text-xs font-bold text-amber-300",
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" sizes="80px" className="object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
