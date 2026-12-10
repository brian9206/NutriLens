import { AppHeader } from "@/components/navigation/app-header";
import { requireUser } from "@/lib/auth/require-user";
import { ScannerClient } from "./scanner-client";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";

export const metadata = { title: "Scan food" };

export default async function ScannerPage() {
  const user = await requireUser();
  const dict = await getDictionary(toLocale(user.locale));
  return <><AppHeader name={user.name} image={user.image} /><div className="page-shell"><h1 className="font-display text-3xl font-extrabold tracking-tight">{dict.scanner.title}</h1><p className="mt-2 text-sm leading-6 text-zinc-400">{dict.scanner.copy}</p><ScannerClient /></div></>;
}
