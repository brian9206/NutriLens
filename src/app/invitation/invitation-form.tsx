"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";
import { submitInvitationCode, type InvitationState } from "./actions";

const initialState: InvitationState = {};

export function InvitationForm({ email }: { email: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(submitInvitationCode, initialState);
  return (
    <form action={formAction} className="mt-6 space-y-4">
      <input type="hidden" name="email" value={email} />
      <div>
        <Label htmlFor="invitation-code">{t("invitation.codeLabel")}</Label>
        <Input id="invitation-code" name="code" autoComplete="off" required disabled={pending} />
      </div>
      {state.invalid && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-300">
          {t("invitation.invalid")}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />}
        {t("invitation.submit")}
      </Button>
    </form>
  );
}
