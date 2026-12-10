import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getRequestDictionary } from "@/lib/i18n/locale";
import { TargetForm } from "./target-form";

export const metadata = { title: "Nutrition targets" };
export default async function TargetsPage() {
  const dict = await getRequestDictionary();
  const tg = dict.targets;
  return <div className="page-shell"><Link href="/account" className="inline-flex min-h-11 items-center gap-2 text-xs text-zinc-400"><ArrowLeft className="size-4" />{tg.back}</Link><h1 className="font-display text-3xl font-extrabold">{tg.title}</h1><p className="mt-2 text-sm leading-6 text-zinc-400">{tg.copy}</p><TargetForm /></div>;
}
