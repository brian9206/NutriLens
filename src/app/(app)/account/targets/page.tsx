import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { calculateHydrationTarget } from "@/lib/nutrition/calculations";
import { getRequestDictionary } from "@/lib/i18n/locale";
import { AppHeader } from "@/components/navigation/app-header";
import { TargetForm } from "./target-form";

export const metadata = { title: "Nutrition targets" };
export default async function TargetsPage() {
  const user = await requireUser();
  const dict = await getRequestDictionary();
  const tg = dict.targets;
  // The water target stays a required column, so when water tracking is off the form hides the
  // field but still submits the latest value (or a weight-derived default).
  const latestTarget = await prisma.nutritionTarget.findFirst({ where: { userId: user.id }, orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }] });
  const defaultHydrationMl = latestTarget?.hydrationMl ?? calculateHydrationTarget(Number(user.profile?.weightKg ?? 70));
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell"><Link href="/account" className="inline-flex min-h-11 items-center gap-2 text-xs text-zinc-400"><ArrowLeft className="size-4" />{tg.back}</Link><h1 className="font-display text-3xl font-extrabold">{tg.title}</h1><p className="mt-2 text-sm leading-6 text-zinc-400">{tg.copy}</p><TargetForm waterTracking={user.preferences?.waterTracking ?? true} defaultHydrationMl={defaultHydrationMl} /></div></>;
}
