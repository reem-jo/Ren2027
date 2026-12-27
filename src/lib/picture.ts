const MAX_SIDE = 1200;

/**
 * Shrinks a picture and draws it again as a new JPEG. The copy has no metadata,
 * so the place and time a photo was taken never enter the planner.
 */
export async function preparePicture(file: File): Promise<{ data: string; ratio: number }> {
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const draw = canvas.getContext('2d')!;
    draw.fillStyle = '#fff'; // JPEG has no transparency
    draw.fillRect(0, 0, canvas.width, canvas.height);
    draw.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL('image/jpeg', 0.82), ratio: canvas.height / canvas.width };
  } finally {
    image.close();
  }
}
