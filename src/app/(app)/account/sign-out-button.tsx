"use client";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/provider";
export function SignOutButton() {
  const t = useT();
  return <Button variant="destructive" className="mt-0 w-full lg:col-span-2 lg:w-auto lg:justify-self-start" onClick={() => { localStorage.removeItem("nutrilens:last-dashboard"); void signOut({ callbackUrl: "/" }); }}><LogOut className="size-4" />{t("account.signOut")}</Button>;
}
