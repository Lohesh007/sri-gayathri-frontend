/**
 * Adaptive hero image classification utility based on natural image dimensions.
 * Ensures uniform visual framing across slides while protecting banners, text-bearing
 * posters, transparent cutouts, and low-resolution sources on mobile viewports.
 */

export const classifyHeroImageDimensions = ({
  width = 0,
  height = 0,
  isFallback = false,
} = {}) => {
  if (isFallback || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      mode: "fallback",
      objectFit: "contain",
      objectPosition: "center",
      cssClass: "hero-mobile-img--fallback",
    };
  }

  // Very small images avoid aggressive cover-upscaling that blurs product details
  if (width < 220 && height < 220) {
    return {
      mode: "small",
      objectFit: "contain",
      objectPosition: "center",
      cssClass: "hero-mobile-img--small",
    };
  }

  const aspectRatio = width / height;

  // Wide promotional banners (e.g. > 2.05:1) contain cleanly inside full width so text stays unclipped
  if (aspectRatio >= 2.05) {
    return {
      mode: "wide-banner",
      objectFit: "contain",
      objectPosition: "center",
      cssClass: "hero-mobile-img--banner",
    };
  }

  // Very tall vertical posters (e.g. <= 0.58:1) contain cleanly inside fixed container height
  if (aspectRatio <= 0.58) {
    return {
      mode: "tall-poster",
      objectFit: "contain",
      objectPosition: "center",
      cssClass: "hero-mobile-img--tall",
    };
  }

  // Standard portraits (3:4, 4:5, 2:3) use cover biased slightly upward to keep crowns/heads framed
  if (aspectRatio < 0.88) {
    return {
      mode: "portrait-cover",
      objectFit: "cover",
      objectPosition: "center 24%",
      cssClass: "hero-mobile-img--portrait-cover",
    };
  }

  // Standard square (1:1) and landscape (4:3, 16:9) fill the uniform mobile frame attractively
  return {
    mode: "cover",
    objectFit: "cover",
    objectPosition: "center",
    cssClass: "hero-mobile-img--cover",
  };
};
