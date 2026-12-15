import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { ManualEntryForm } from "./manual-entry-form";
import { AppHeader } from "@/components/navigation/app-header";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";

export const metadata = { title: "Add food manually" };
export default async function NewFoodPage() {
  const user = await requireUser();
  const dict = await getDictionary(toLocale(user.locale));
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell"><Link href="/diary" className="inline-flex min-h-11 items-center gap-2 text-xs text-zinc-400"><ArrowLeft className="size-4" />{dict.diary.diaryBack}</Link><h1 className="mt-2 font-display text-3xl font-extrabold">{dict.diary.manualTitle}</h1><p className="mt-2 text-sm text-zinc-400">{dict.diary.manualCopy}</p><ManualEntryForm timezone={user.timezone} /></div></>;
}
