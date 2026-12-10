import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ApiError } from "@/lib/api/response";
import { prisma } from "@/lib/db";

export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      profile: true,
      preferences: true,
      allergies: { include: { allergy: true } },
    },
  });
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user || user.deletionPendingAt) redirect("/sign-in");
  return user;
}

export async function requireApiUser() {
  const session = await auth();
  if (!session?.user?.id) throw new ApiError(401, "UNAUTHENTICATED", "Sign in is required.");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { profile: true, preferences: true },
  });
  if (!user || user.deletionPendingAt) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in is required.");
  }
  return user;
}
