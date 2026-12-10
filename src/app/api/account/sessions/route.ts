import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json } from "@/lib/api/response";

export async function GET() {
  try { const user = await requireApiUser(); const rows = await prisma.session.findMany({ where: { userId: user.id, expires: { gt: new Date() } }, select: { expires: true } }); return json({ data: rows }); } catch (error) { return apiError(error); }
}

export async function DELETE() {
  try {
    const user = await requireApiUser();
    const cookieStore = await cookies();
    const current = cookieStore.get("authjs.session-token")?.value ?? cookieStore.get("__Secure-authjs.session-token")?.value;
    await prisma.session.deleteMany({ where: { userId: user.id, ...(current ? { sessionToken: { not: current } } : {}) } });
    return json({ data: { revoked: true } });
  } catch (error) { return apiError(error); }
}
