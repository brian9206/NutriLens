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
        "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-hairline bg-raised font-mono text-[11px] font-semibold text-accent",
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" sizes="80px" className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
