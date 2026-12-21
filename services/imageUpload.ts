/**
 * Prepara unha foto para subila: as fotos de móbil poden pesar 10 MB ou máis,
 * así que se redimensionan no navegador (lado maior 2400 px, JPEG) antes de enviar.
 * O servidor volve validar e procesar todo, isto só aforra tempo e datos.
 */

const MAX_SIDE = 2400;
const SKIP_BELOW_BYTES = 1_200_000;
const PASSTHROUGH_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif';

export const isImageFile = (file: File): boolean => /^image\/(jpeg|png|webp|gif)$/.test(file.type) || /\.(jpe?g|png|webp|gif)$/i.test(file.name);

export const prepareImageForUpload = async (file: File): Promise<{ blob: Blob; filename: string }> => {
  // Imaxes pequenas (ou GIF): sóbense tal cal.
  if (file.size <= SKIP_BELOW_BYTES && PASSTHROUGH_TYPES.includes(file.type)) return { blob: file, filename: file.name };
  if (file.type === 'image/gif') return { blob: file, filename: file.name };

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.fillStyle = '#ffffff'; // JPEG non ten transparencia
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return { blob: file, filename: file.name };
    return { blob, filename: file.name.replace(/\.[^.]+$/, '') + '.jpg' };
  } catch {
    // Formato que o navegador non sabe decodificar: que o intente o servidor.
    return { blob: file, filename: file.name };
  }
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};
