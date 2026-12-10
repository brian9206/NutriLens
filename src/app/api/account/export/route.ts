import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError } from "@/lib/api/response";

export async function GET() {
  try {
    const user = await requireApiUser();
    const [profile, targets, consents, preferences, allergies, scans, foodLogs, hydration, bookmarks, shares, insights] = await Promise.all([
      prisma.profile.findUnique({ where: { userId: user.id } }), prisma.nutritionTarget.findMany({ where: { userId: user.id }, orderBy: { effectiveDate: "asc" } }),
      prisma.consent.findMany({ where: { userId: user.id } }), prisma.preference.findUnique({ where: { userId: user.id } }),
      prisma.userAllergy.findMany({ where: { userId: user.id }, include: { allergy: true } }),
      prisma.scan.findMany({
        where: { userId: user.id },
        // Media metadata is part of the export, but the image bytes are not: they would turn the
        // JSON into megabytes of base64/byte triples that the reader cannot use.
        include: {
          versions: true, narrative: true,
          media: { select: { id: true, mimeType: true, bytes: true, checksum: true, width: true, height: true, status: true, createdAt: true } },
        },
      }),
      prisma.foodLogEntry.findMany({ where: { userId: user.id } }), prisma.hydrationEntry.findMany({ where: { userId: user.id } }),
      prisma.bookmark.findMany({ where: { userId: user.id } }), prisma.sharedLink.findMany({ where: { userId: user.id } }),
      prisma.weeklyInsight.findMany({ where: { userId: user.id } }),
    ]);
    const payload = { exportedAt: new Date().toISOString(), account: { name: user.name, email: user.email, timezone: user.timezone, locale: user.locale }, profile, targets, consents, preferences, allergies: allergies.map((a) => a.allergy.name), scans, foodLogs, hydration, bookmarks, shares: shares.map((s) => ({ ...s, tokenHash: undefined })), insights };
    return new Response(JSON.stringify(payload, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="nutrilens-export-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
