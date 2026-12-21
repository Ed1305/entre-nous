/** Re-encodes an image to JPEG (max 1600 px). This also strips EXIF data such as GPS location. */
export async function prepareImage(file: File): Promise<File> {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
  if (!allowed.includes(file.type)) throw new Error("Choisissez une photo (JPEG, PNG, WebP ou HEIC).");
  if (file.size > 15 * 1024 * 1024) throw new Error("Cette photo est trop lourde (15 Mo maximum).");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Impossible de lire cette photo.");
  });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("Impossible de préparer cette photo.");
  if (blob.size > 5 * 1024 * 1024) throw new Error("Cette photo reste trop lourde après compression.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
