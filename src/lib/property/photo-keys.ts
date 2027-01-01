/** Where an uploaded property photo is kept. Only these keys are ever served to the public. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const PATTERN = /^photos\/([A-Za-z0-9_-]{1,64})\/[A-Za-z0-9_-]{1,64}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export const photoKey = (organizationId: string, propertyId: string, uuid: string, ext: string) => `photos/${organizationId}/${propertyId}/${uuid}.${ext}`;

export const isPhotoKey = (key: string) => PATTERN.test(key);

/** The stored file behind a photo link, when it is one of this business's uploads. */
export function photoKeyOf(url: string, organizationId: string): string | null {
  if (!url.startsWith("/media/")) return null;
  const key = url.slice("/media/".length);
  return PATTERN.exec(key)?.[1] === organizationId ? key : null;
}
