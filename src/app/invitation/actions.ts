"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";
import {
  createInvitationGrant,
  INVITATION_COOKIE,
  INVITATION_COOKIE_OPTIONS,
  isInvitationCodeValid,
} from "@/lib/auth/invitation";
import { env } from "@/lib/env";

export type InvitationState = { invalid?: boolean };

export async function submitInvitationCode(
  _state: InvitationState,
  formData: FormData,
): Promise<InvitationState> {
  if (env.ALLOW_PUBLIC_REGISTRATION) redirect("/");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const code = String(formData.get("code") ?? "");
  if (!email || !isInvitationCodeValid(code, env.INVITATION_CODE)) {
    return { invalid: true };
  }

  // Proof that the code was accepted, bound to this Google email and valid for ten
  // minutes. The signIn callback consumes it before the adapter may insert the user.
  (await cookies()).set(
    INVITATION_COOKIE,
    createInvitationGrant(email, env.AUTH_SECRET),
    INVITATION_COOKIE_OPTIONS,
  );
  await signIn("google", { redirectTo: "/home" });
  return {};
}
