import { contentTypeFor } from "@/lib/checkin/ids";
import { isPhotoKey } from "@/lib/property/photo-keys";
import { getObject } from "@/lib/storage/object-store";

const missing = () => new Response("Not found", { status: 404 });

/**
 * Public property photos from private storage. Only `photos/` keys pass: guest IDs sit in the same
 * bucket and must never be reachable here. A key is never reused, so the photo can be cached for good.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (!isPhotoKey(key)) return missing();
  try {
    return new Response(await getObject(key), {
      headers: { "content-type": contentTypeFor(key), "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
    });
  } catch {
    return missing();
  }
}
