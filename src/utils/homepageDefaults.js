import { STORE_CATEGORIES, formatProductDescription, getSafeImageSrc } from "./productHelpers";

export const HERO_MODE_OPTIONS = [
  {
    value: "featured",
    title: "Featured Product",
    defaultLabel: "Featured Product",
    desc: "Hand-pick a specific product from your store catalog to spotlight first in the homepage hero.",
  },
  {
    value: "new_arrivals",
    title: "New Arrivals",
    defaultLabel: "New Arrival",
    desc: "Automatically showcase your most recently added active products sorted by creation date.",
  },
  {
    value: "popular",
    title: "Popular Products",
    defaultLabel: "Popular Product",
    desc: "Rank products automatically from completed non-cancelled customer orders (or safe catalog fallback).",
  },
];

// Preserves the finalized category images cleanly across Homepage & Admin previews.
export const CATEGORY_VISUAL_META = {
  Rosaries: {
    title: "Rosaries",
    desc: "Thread, wood, 10 bead & chain rosaries",
    img: "/category-images/rosary.jpg",
    objectPosition: "50% 52%",
  },
  Statues: {
    title: "Statues",
    desc: "Ceramic, fibre, PoP & radium statues",
    img: "/category-images/statues.webp",
    objectPosition: "50% 24%",
  },
  Photos: {
    title: "Photos",
    desc: "Framed wall photos & holy pictures",
    img: "/category-images/photo.webp",
    objectPosition: "50% 10%",
  },
  Cross: {
    title: "Cross",
    desc: "Altar standing and wall crucifixes",
    img: "/category-images/cross.jpg",
    objectPosition: "50% 50%",
  },
  Keychain: {
    title: "Keychain",
    desc: "Devotional keychains & holy pendants",
    img: "/category-images/keychain.webp",
    objectPosition: "50% 50%",
  },
  Others: {
    title: "Others",
    desc: "Car stands, candle stands, prayer books & gifts",
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1796269959/sri-gayathri-products/tosz0mc1mmbxnxhf9unz.jpg",
    objectPosition: "50% 50%",
  },
  Lights: {
    title: "Lights",
    desc: "Rosary lights, candle lights & sanctuary lamps",
    img: "/category-images/cross.jpg",
    objectPosition: "50% 50%",
  },
  Bangles: {
    title: "Bangles",
    desc: "Covering, glass & traditional religious bangles",
    img: "/category-images/rosary.jpg",
    objectPosition: "50% 52%",
  },
  Chains: {
    title: "Chains",
    desc: "Stainless steel, covering & German chains",
    img: "/category-images/keychain.webp",
    objectPosition: "50% 50%",
  },
};

export const DEFAULT_HOMEPAGE_CATEGORIES = [
  { category: "Rosaries", visible: true, order: 0 },
  { category: "Statues", visible: true, order: 1 },
  { category: "Photos", visible: true, order: 2 },
  { category: "Cross", visible: true, order: 3 },
  { category: "Keychain", visible: true, order: 4 },
  { category: "Others", visible: true, order: 5 },
  ...Object.keys(STORE_CATEGORIES)
    .filter((k) => !["Rosaries", "Statues", "Photos", "Cross", "Keychain", "Others"].includes(k))
    .map((category, idx) => ({ category, visible: false, order: idx + 6 })),
];

export const FALLBACK_HERO_SLIDES = [
  {
    _id: "6ac73378d5e5999623b13798",
    name: "Our Lady of Velankanni Statue (30 Inches)",
    category: "Statues",
    subcategory: "30 Inch Fibre Statue",
    price: 7500,
    mrp: 8500,
    image: "https://res.cloudinary.com/dontth6xt/image/upload/v1791439735/fu7etcqbwf0hjewkhowz.jpg",
    description: "Hand-finished 30-inch Our Lady of Health altar statue crafted for homes, chapels, and parishes.",
  },
  {
    _id: "6ac733e6d5e5999623b1379d",
    name: "Our Lady of Velankanni Statue (24 Inches)",
    category: "Statues",
    subcategory: "24 Inch Radium Statue",
    price: 5500,
    mrp: 6200,
    image: "https://res.cloudinary.com/dontth6xt/image/upload/v1791439845/fumps9plzpepjwh9vusk.jpg",
    description: "24-inch radiant finish Velankanni statue prepared in our traditional workshop.",
  },
  {
    _id: "6abe004d4fa9600f854e9153",
    name: "Holy Family Statue (16 Inches)",
    category: "Statues",
    subcategory: "White Holy Family",
    price: 2400,
    mrp: 2900,
    image: "https://res.cloudinary.com/dontth6xt/image/upload/v1790836812/oect0gsmzmlehgysknz1.png",
    description: "Serene ivory-and-gold trimmed 16-inch Holy Family statue for family prayer corners.",
  },
  {
    _id: "6abe00274fa9600f854e9145",
    name: "Sacred Heart of Jesus Statue (12 Inches)",
    category: "Statues",
    subcategory: "12 Inch Statue",
    price: 1200,
    mrp: 1500,
    image: "https://res.cloudinary.com/dontth6xt/image/upload/v1790836774/vlokcmeyjj3au3sgucwl.png",
    description: "Classic 12-inch Sacred Heart devotional statue with detailed hand-painted finish.",
  },
  {
    _id: "6abe14d3d5e5999623b13532",
    name: "Navy Blue Glossy Finish Chain Rosary",
    category: "Rosaries",
    subcategory: "Chain Rosary",
    price: 250,
    mrp: 350,
    image: "https://res.cloudinary.com/dontth6xt/image/upload/v1790842066/qiuaepy4kg8cqympd7n7.jpg",
    description: "Smooth deep-blue beads linked with durable chain and metallic crucifix.",
  },
  {
    _id: "6ac73413d5e5999623b137a0",
    name: "Golden Thread Rosary",
    category: "Rosaries",
    subcategory: "Thread Rosary",
    price: 300,
    mrp: 400,
    image: "https://res.cloudinary.com/dontth6xt/image/upload/v1791272632/updljenhl9jtonnmel6x.jpg",
    description: "Hand-knotted golden rosary crafted for daily devotion and gifting.",
  },
];

export const parsePriceValue = (value) => {
  const num = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(num) ? num : 0;
};

export const getHeroShortDescription = (slide) => {
  const formatted = formatProductDescription(slide?.description);
  if (formatted.length <= 135) return formatted;
  return `${formatted.slice(0, 132).trim()}...`;
};

export const resolveCategoryDisplay = (entry) => {
  const key = entry?.category || entry?.name || "";
  const meta = CATEGORY_VISUAL_META[key] || {};
  const fallbackImg = meta.img || entry?.sampleProductImage;
  const imgSrc = getSafeImageSrc(
    // Prefer real category photography for core 6 categories, and real catalog photo when available for Lights/Bangles/Chains
    ["Lights", "Bangles", "Chains"].includes(key) && entry?.sampleProductImage
      ? entry.sampleProductImage
      : fallbackImg
  );

  return {
    name: key,
    title: meta.title || key,
    desc: meta.desc || `Explore ${key} items`,
    img: imgSrc,
    objectPosition: meta.objectPosition || "50% 50%",
    productCount: typeof entry?.productCount === "number" ? entry.productCount : null,
  };
};

export const HERO_IMAGE_STANDARD = {
  width: 1200,
  height: 1500,
  aspectRatio: "4:5",
  backgroundColor: "#FAF1E2",
  productCoverage: "80–85%",
  note: "Prepare hero images externally at 1200 × 1500 px (4:5 portrait) on a warm ivory background with the product centred at ~80–85% height.",
};
