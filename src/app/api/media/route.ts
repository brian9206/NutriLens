import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";
import { createMediaFromUpload } from "@/lib/media/create";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "FILE_REQUIRED", "Choose an image.");
    const media = await createMediaFromUpload(user.id, file);
    return json({ data: { id: media.id } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
