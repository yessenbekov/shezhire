/** Shrinks a photo to something a phone can upload over a weak connection: longest side 1280 px, JPEG. */
export async function resizePhoto(file: Blob, max = 1280, quality = 0.82): Promise<Blob> {
  let source: ImageBitmap | HTMLImageElement;
  let url: string | null = null;
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Older browsers: decode through an <img>, which applies the camera rotation itself.
    url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    source = img;
  }
  try {
    const w0 = 'naturalWidth' in source ? source.naturalWidth : source.width;
    const h0 = 'naturalHeight' in source ? source.naturalHeight : source.height;
    if (!w0 || !h0) throw new Error('empty image');
    const k = Math.min(1, max / Math.max(w0, h0));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w0 * k);
    canvas.height = Math.round(h0 * k);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#1b2427';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob) throw new Error('encode failed');
    return blob;
  } finally {
    if ('close' in source) source.close();
    if (url) URL.revokeObjectURL(url);
  }
}
