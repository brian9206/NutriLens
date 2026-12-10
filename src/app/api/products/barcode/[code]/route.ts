import { requireApiUser } from "@/lib/auth/require-user";
import { ApiError, apiError, json } from "@/lib/api/response";
import { fetchBarcodeProduct } from "@/lib/products/open-food-facts";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    await requireApiUser();
    const { code } = await params;
    if (!/^\d{8,14}$/.test(code)) throw new ApiError(400, "INVALID_BARCODE", "Use an 8–14 digit barcode.");
    const product = await fetchBarcodeProduct(code);
    if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "This barcode is not in Open Food Facts. Use a label photo or text description instead.");
    return json({ data: product });
  } catch (error) {
    return apiError(error);
  }
}
