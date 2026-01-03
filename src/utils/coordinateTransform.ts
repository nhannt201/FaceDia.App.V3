import { responsive } from './responsive';

export const DISPLAY_WIDTH = responsive.widthPixel(375);
export const DISPLAY_HEIGHT = responsive.widthPixel(375);

/**
 * Transform coordinates from original image space to display space.
 * The API returns bounding box coordinates in the ORIGINAL image dimensions.
 * We need to scale them to fit the display container while preserving aspect ratio.
 *
 * @param x - X coordinate in original image space
 * @param y - Y coordinate in original image space
 * @param originalWidth - Width of the original image
 * @param originalHeight - Height of the original image
 * @returns Transformed coordinates for display
 */
export const transformCoordinates = (
  x: number,
  y: number,
  originalWidth: number,
  originalHeight: number,
) => {
  // Handle edge case where dimensions are not yet available
  if (!originalWidth || !originalHeight) {
    return { x: 0, y: 0 };
  }

  // Calculate scale factor to fit image in display area (aspect-fit/cover)
  // Using cover mode to match resizeMode="cover" in Image component
  const scaleX = DISPLAY_WIDTH / originalWidth;
  const scaleY = DISPLAY_HEIGHT / originalHeight;

  // For "cover" mode, use the larger scale (image fills container, may crop edges)
  const scale = Math.max(scaleX, scaleY);

  // Calculate the scaled image dimensions
  const scaledWidth = originalWidth * scale;
  const scaledHeight = originalHeight * scale;

  // Calculate offsets for centering (negative when image is larger than container)
  const xOffset = (DISPLAY_WIDTH - scaledWidth) / 2;
  const yOffset = (DISPLAY_HEIGHT - scaledHeight) / 2;

  return {
    x: x * scale + xOffset,
    y: y * scale + yOffset,
  };
};
