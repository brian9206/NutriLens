import { requireUser } from "@/lib/auth/require-user";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <main id="main" className="min-h-dvh">{children}</main>;
}
