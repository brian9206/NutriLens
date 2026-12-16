import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

// The scan archive is the diary history now: one searchable list of what you actually ate.
export default async function ScansRedirect({ searchParams }: { searchParams: Promise<{ bookmarked?: string }> }) {
  const { bookmarked } = await searchParams;
  redirect(bookmarked === "true" ? "/diary/history?filter=bookmarked" : "/diary/history");
}
