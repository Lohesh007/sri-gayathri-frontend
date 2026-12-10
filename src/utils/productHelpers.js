// Shared storefront taxonomy, formatting, and safe image helpers.

export const STORE_NAME = "Sri Gayathri Religious";
export const STORE_FULL_NAME = "Sri Gayathri Religious & Fancy";
export const STORE_LOCATION = "Velankanni";

export const TEST_PRODUCT_PATTERN = /^test(\s+product)?$/i;

export const isStorefrontVisibleProduct = (product) =>
  Boolean(
    product &&
      product._id &&
      product.isActive !== false &&
      typeof product.name === "string" &&
      product.name.trim() &&
      !TEST_PRODUCT_PATTERN.test(product.name.trim()) &&
      typeof product.image === "string" &&
      product.image.trim()
  );

export const STORE_CATEGORIES = {
  Rosaries: ["chain rosary", "thread rosary", "10 bead rosaries", "wood rosary", "baby rosaries"],
  Statues: ["ceramic statues", "pop statues", "fibre statues", "radium statues"],
  Photos: ["wood framed photos", "unframed photos", "golden framed photos"],
  Cross: ["steel cross", "wooden cross"],
  Keychain: ["metal keychain", "wooden keychain", "crystal keychain", "photo keychain", "general keychain"],
  Others: ["car stands", "candle stands", "stickers & badges", "prayer books", "general items"],
  Lights: ["rosary lights", "candle lights", "light statues", "night lamps", "christmas star lights"],
  Bangles: ["covering bangles", "glass bangles", "metal bangles"],
  Chains: ["stainless steel chain", "covering chain", "german chain"],
};

// Lightweight inline SVG placeholder shown when a product image URL fails or is missing.
export const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23F1EADF'/%3E%3Cg stroke='%23783D42' stroke-opacity='0.45' stroke-width='8' stroke-linecap='round'%3E%3Cline x1='200' y1='120' x2='200' y2='260'/%3E%3Cline x1='155' y1='170' x2='245' y2='170'/%3E%3C/g%3E%3Ctext x='200' y='310' text-anchor='middle' fill='%2344352E' font-family='sans-serif' font-size='18' font-weight='600'%3EImage Unavailable%3C/text%3E%3C/svg%3E";

/**
 * Normalizes legacy DB subcategory typo ("10 beat rosaries") so UI filters and
 * labels consistently display "10 Bead Rosaries" while matching existing records.
 */
export const normalizeSubcategoryKey = (sub) => {
  if (!sub || typeof sub !== "string") return "";
  const cleaned = sub.trim().toLowerCase();
  if (cleaned === "10 beat rosaries") return "10 bead rosaries";
  return cleaned;
};

/**
 * Formats category or subcategory strings into consistent Title Case labels.
 */
export const formatCategoryLabel = (value) => {
  if (!value || typeof value !== "string") return "";
  const normalized = normalizeSubcategoryKey(value);
  return normalized
    .split(/\s+/)
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
    .join(" ");
};

/**
 * Matches a URL category parameter case-insensitively against known STORE_CATEGORIES.
 */
export const resolveCategoryParam = (rawParam) => {
  if (!rawParam || typeof rawParam !== "string") return "All";
  const trimmed = rawParam.trim();
  if (!trimmed || trimmed.toLowerCase() === "all") return "All";
  const matched = Object.keys(STORE_CATEGORIES).find(
    (key) => key.toLowerCase() === trimmed.toLowerCase()
  );
  return matched || trimmed;
};

/**
 * Cleans product descriptions by stripping raw Markdown formatting markers (e.g. **bold**),
 * normalizing excessive whitespace, and returning a clean non-empty fallback when blank.
 */
export const formatProductDescription = (description) => {
  if (!description || typeof description !== "string") {
    return "Religious and devotional item from Sri Gayathri Religious & Fancy, Velankanni.";
  }

  const cleaned = description
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/\*\*+/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned || "Religious and devotional item from Sri Gayathri Religious & Fancy, Velankanni.";
};

/**
 * Returns safe image source or fallback placeholder SVG URI.
 */
export const getSafeImageSrc = (src) => {
  if (!src || typeof src !== "string" || !src.trim()) return FALLBACK_IMAGE;
  return src;
};

/**
 * Shared image error handler that swaps broken images cleanly to the placeholder once.
 */
export const handleImageFallback = (e) => {
  if (e?.currentTarget && e.currentTarget.dataset.fallbackApplied !== "true") {
    e.currentTarget.dataset.fallbackApplied = "true";
    e.currentTarget.src = FALLBACK_IMAGE;
  }
};

export const FREE_SHIPPING_THRESHOLD = 1000;
export const STANDARD_SHIPPING_CHARGE = 50;

export const calculateShippingCharge = (subtotal) => {
  const num = Number(subtotal);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num < FREE_SHIPPING_THRESHOLD ? STANDARD_SHIPPING_CHARGE : 0;
};

export const calculateCartTotals = (items = []) => {
  const list = Array.isArray(items) ? items : [];
  const rawSubtotal = list.reduce((sum, item) => {
    const price = Number(item?.price);
    const qty = Number(item?.quantity);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(qty) || qty <= 0) {
      return sum;
    }
    return sum + Math.round(price * 100) * qty;
  }, 0);
  const subtotal = Number((rawSubtotal / 100).toFixed(2));
  const shippingCharge = calculateShippingCharge(subtotal);
  const totalAmount = Number((subtotal + shippingCharge).toFixed(2));
  return {
    subtotal,
    shippingCharge,
    totalAmount,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  };
};

export const isValidIndianPincode = (raw) => /^[1-9]\d{5}$/.test(String(raw || "").trim());

export const extractIndianPincode = (text) => {
  if (typeof text !== "string") return "";
  const matches = text.match(/\b([1-9]\d{5})\b/g);
  return matches && matches.length > 0 ? matches[matches.length - 1] : "";
};
