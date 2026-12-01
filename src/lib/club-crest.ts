/** Trim transparent margins and fit the original artwork onto a consistent square. */
export async function normalizeClubCrest(file: File): Promise<Blob> {
  if (!["image/png", "image/webp"].includes(file.type)) throw new Error("Choose a PNG or WebP crest.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Crest must be smaller than 5 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width > 4096 || bitmap.height > 4096) throw new Error("Crest dimensions must be at most 4096 × 4096.");
    const source = document.createElement("canvas");
    source.width = bitmap.width; source.height = bitmap.height;
    const ctx = source.getContext("2d");
    if (!ctx) throw new Error("Unable to prepare the crest.");
    ctx.drawImage(bitmap, 0, 0);
    const pixels = ctx.getImageData(0, 0, source.width, source.height).data;
    let left = source.width, top = source.height, right = -1, bottom = -1;
    for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
      if ((pixels[(y * source.width + x) * 4 + 3] ?? 0) > 0) {
        left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) throw new Error("The crest image is empty.");
    const output = document.createElement("canvas"); output.width = 256; output.height = 256;
    const target = output.getContext("2d");
    if (!target) throw new Error("Unable to prepare the crest.");
    const width = right - left + 1, height = bottom - top + 1;
    const scale = 240 / Math.max(width, height);
    target.drawImage(source, left, top, width, height, (256 - width * scale) / 2, (256 - height * scale) / 2, width * scale, height * scale);
    return await new Promise<Blob>((resolve, reject) => output.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Unable to prepare the crest.")), "image/png"));
  } finally { bitmap.close(); }
}