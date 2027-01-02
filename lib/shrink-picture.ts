const LONGEST_SIDE = 2000;
const SMALL_ENOUGH = 300 * 1024;

/**
 * Makes a large picture lighter before it is sent: at most 2000 pixels wide or high, saved as WebP.
 * A picture that is small, moves (GIF), cannot be read here or would not get smaller is sent as it is.
 */
export const shrinkPicture = async (file: File): Promise<File> => {
  if (file.size <= SMALL_ENOUGH || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const light = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.88));
    if (!light || light.type !== 'image/webp' || light.size >= file.size) return file;
    return new File([light], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' });
  } catch {
    return file;
  }
};
