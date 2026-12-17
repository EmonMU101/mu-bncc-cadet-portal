import type { CompressedImageAsset } from '../types/cadet';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function isSupportedImageFile(file: File): boolean {
  return ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase());
}

/**
 * Compresses an uploaded image file client-side via HTML5 Canvas so that its
 * longest dimension does not exceed `maxDimension`, returning raw Base64 + Data URL.
 */
export function compressImageToBase64(
  file: File,
  maxDimension: number,
  quality = 0.84
): Promise<CompressedImageAsset> {
  return new Promise((resolve, reject) => {
    if (!isSupportedImageFile(file)) {
      reject(new Error('শুধুমাত্র JPG বা PNG ছবি আপলোড করুন (Only JPG or PNG images are supported).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ফাইলটি পড়া যায়নি (Failed to read image file).'));

    reader.onload = () => {
      const resultUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!resultUrl) {
        reject(new Error('ছবির ডেটা খালি (Empty image data).'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি (Unable to decode image).'));

      img.onload = () => {
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;

        if (targetWidth > maxDimension || targetHeight > maxDimension) {
          if (targetWidth >= targetHeight) {
            targetHeight = Math.round((targetHeight * maxDimension) / targetWidth);
            targetWidth = maxDimension;
          } else {
            targetWidth = Math.round((targetWidth * maxDimension) / targetHeight);
            targetHeight = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        // Fill white background before drawing so transparent PNGs flatten cleanly as JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const outputMime = 'image/jpeg';
        const compressedDataUrl = canvas.toDataURL(outputMime, quality);
        const commaIndex = compressedDataUrl.indexOf(',');
        const base64 = commaIndex >= 0 ? compressedDataUrl.slice(commaIndex + 1) : compressedDataUrl;

        resolve({
          base64,
          mimeType: outputMime,
          dataUrl: compressedDataUrl,
          width: targetWidth,
          height: targetHeight,
        });
      };

      img.src = resultUrl;
    };

    reader.readAsDataURL(file);
  });
}
