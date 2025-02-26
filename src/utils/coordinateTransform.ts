import { responsive } from './responsive';

export const TARGET_WIDTH = 800;
export const TARGET_HEIGHT = 600;
export const DISPLAY_WIDTH = responsive.widthPixel(375);
export const DISPLAY_HEIGHT = responsive.widthPixel(375);

interface AspectRatioResult {
  xOffset: number;
  yOffset: number;
  aspect: number;
}

export function calculateAspectAndOffset(
  sourceWidth: number,
  sourceHeight: number,
  destinationWidth: number,
  destinationHeight: number,
): AspectRatioResult {
  const widthAspect = destinationWidth / sourceWidth;
  const heightAspect = destinationHeight / sourceHeight;
  let xOffset = 0;
  let yOffset = 0;
  let aspect;

  if (sourceWidth > sourceHeight) {
    // For landscape images
    aspect = Math.min(widthAspect, heightAspect);
    xOffset = (destinationWidth - sourceWidth * aspect) / 2;
    yOffset = (destinationHeight - sourceHeight * aspect) / 2;
  } else {
    // For portrait or square images
    if (heightAspect < widthAspect) {
      aspect = heightAspect;
      xOffset = (destinationWidth - sourceWidth * aspect) / 2;
    } else {
      aspect = widthAspect;
      yOffset = (destinationHeight - sourceHeight * aspect) / 2;
    }
  }

  return { xOffset, yOffset, aspect };
}

export const transformCoordinates = (
  x: number,
  y: number,
  originalWidth: number,
  originalHeight: number,
) => {
  const { xOffset, yOffset, aspect } = calculateAspectAndOffset(
    originalWidth,
    originalHeight,
    TARGET_WIDTH,
    TARGET_HEIGHT,
  );

  // Normalize coordinates relative to target dimensions
  const normalizedX = (x - xOffset) / aspect;
  const normalizedY = (y - yOffset) / aspect;

  if (originalWidth > originalHeight) {
    // For landscape images, calculate scale based on height ratio
    const scale = DISPLAY_HEIGHT / originalHeight;
    const scaledX = normalizedX * scale;
    const scaledY = normalizedY * scale;

    // Center horizontally if needed
    const totalWidth = originalWidth * scale;
    const xAdjustment = (DISPLAY_WIDTH - totalWidth) / 2;

    return {
      x: scaledX + xAdjustment,
      y: scaledY,
    };
  }

  // For portrait images, use original calculation
  return {
    x: (normalizedX / originalWidth) * DISPLAY_WIDTH,
    y: (normalizedY / originalHeight) * DISPLAY_HEIGHT,
  };
};
