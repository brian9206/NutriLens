import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/require-user";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Set up NutriLens" };

export default async function OnboardingPage() {
  const [user, allergies] = await Promise.all([
    requireUser(),
    prisma.allergy.findMany({ orderBy: { name: "asc" } }),
  ]);
  return (
    <OnboardingForm
      initialName={user.profile ? user.name ?? "" : user.name?.split(" ")[0] ?? ""}
      allergies={allergies.map((a) => ({ id: a.id, name: a.name }))}
      alreadyComplete={Boolean(user.onboardingCompletedAt)}
    />
  );
}
