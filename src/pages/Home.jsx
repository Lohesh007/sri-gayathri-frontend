// src/pages/Home.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { useCatalog } from "../context/CatalogContext";
import {
  FALLBACK_IMAGE,
  STORE_FULL_NAME,
  STORE_LOCATION,
  getSafeImageSrc,
  handleImageFallback,
  isStorefrontVisibleProduct,
} from "../utils/productHelpers";
import { SparkleCrossIcon } from "../components/Icons";
import {
  DEFAULT_HOMEPAGE_CATEGORIES,
  FALLBACK_HERO_SLIDES,
  parsePriceValue,
  getHeroShortDescription,
  resolveCategoryDisplay,
} from "../utils/homepageDefaults";
import "../styles/Home.css";

import fullLogo from "../assets/logo-full.jpg";

const pickDistinctUpToFour = (primaryPool, secondaryPool, excludeIds = new Set()) => {
  const picked = [];
  const usedIds = new Set(excludeIds);

  for (const list of [primaryPool, secondaryPool]) {
    for (const item of list) {
      if (picked.length >= 4) break;
      const id = String(item._id);
      if (!usedIds.has(id)) {
        usedIds.add(id);
        picked.push(item);
      }
    }
    if (picked.length >= 4) break;
  }

  return picked;
};

const MOCK_NEW_ARRIVALS = [
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1796188226/yjuu4s0bquideopyckno.jpg",
    name: "Sleeping joseph statue",
    price: 350,
    _id: "6b0fa843def372d2254160c8",
  },
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1790836986/tjuqos0vbp05ilfcgi7d.jpg",
    name: "crystal stone steel cross",
    price: 350,
    _id: "6abe00fb4fa9600f854e91b7",
  },
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791440372/l8f6yfnnyy6xfppfvfgt.jpg",
    name: "St.Antony Metallic print photo (15 * 11 inches)",
    price: 380,
    _id: "6ac735f5d5e5999623b137b1",
  },
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1796269959/sri-gayathri-products/tosz0mc1mmbxnxhf9unz.jpg",
    name: "candle stand",
    price: 900,
    _id: "6b10e7885ebf097d012c911a",
  },
];

const MOCK_POPULAR = [
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791439939/mpbsnlol1uf78q6r7kun.jpg",
    name: "Our lady of Velankanni Statue 8'' inches",
    price: 750,
    _id: "6ac73444d5e5999623b137a2",
  },
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791785815/qeob9hyphglc4mgar6l4.jpg",
    name: "Green bead hand bracelet",
    price: 40,
    _id: "6acc7b59d5e5999623b13882",
  },
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791788942/xkzlc5yjkwdsps7jumsx.jpg",
    name: "Metal cross keychain",
    price: 80,
    _id: "6acc879088cf46b88c4ac824",
  },
  {
    img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791440271/m5v2y5zsnxp5zhlx1inh.jpg",
    name: "Holy family metallic print photo(15 * 11 inches)",
    price: 380,
    _id: "6ac73590d5e5999623b137ac",
  },
];

const Home = () => {
  const navigate = useNavigate();
  const { products } = useCatalog();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [homepageResolved, setHomepageResolved] = useState(null);
  const [brokenImageSrcs, setBrokenImageSrcs] = useState({});

  // Touch swipe state for mobile cover carousel
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  // Fetch admin-managed public homepage configuration cleanly on mount
  useEffect(() => {
    let active = true;
    API.get("/homepage")
      .then((res) => {
        if (!active) return;
        const resolved = res?.data?.resolved;
        if (resolved && typeof resolved === "object") {
          setHomepageResolved(resolved);
          setCurrentSlide(0);
        }
      })
      .catch(() => {
        // Silently preserve storefront fallback slides & categories when offline/test-mocked
      });
    return () => {
      active = false;
    };
  }, []);

  const coverProducts = useMemo(() => {
    if (Array.isArray(homepageResolved?.heroSlides) && homepageResolved.heroSlides.length > 0) {
      return homepageResolved.heroSlides.map((slide) => ({
        ...slide,
        img: slide.image || slide.img,
        badge: slide.subcategory || slide.category || "Devotional",
      }));
    }
    return FALLBACK_HERO_SLIDES.map((slide) => ({
      ...slide,
      img: slide.image || slide.img,
      badge: slide.subcategory || slide.category || "Devotional",
    }));
  }, [homepageResolved]);

  const carouselEnabled =
    homepageResolved?.carouselEnabled !== undefined
      ? Boolean(homepageResolved.carouselEnabled) && coverProducts.length > 1
      : coverProducts.length > 1;

  const categoriesList = useMemo(() => {
    if (Array.isArray(homepageResolved?.categories)) {
      return homepageResolved.categories.map(resolveCategoryDisplay);
    }
    return DEFAULT_HOMEPAGE_CATEGORIES.filter((c) => c.visible).map(resolveCategoryDisplay);
  }, [homepageResolved]);

  const validCatalogProducts = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    const seenIds = new Set();
    const valid = [];
    for (const item of products) {
      if (!isStorefrontVisibleProduct(item)) continue;
      const id = String(item._id);
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      valid.push(item);
    }
    return valid;
  }, [products]);

  // Auto-advance cover slide only when carousel is enabled cleanly without reduced motion
  useEffect(() => {
    if (!carouselEnabled) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReducedMotion) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % coverProducts.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [carouselEnabled, coverProducts.length]);

  const { newArrivals, popularProducts } = useMemo(() => {
    if (validCatalogProducts.length === 0) {
      return { newArrivals: [], popularProducts: [] };
    }

    const statues = validCatalogProducts.filter((p) => p.category === "Statues");
    const nonStatues = validCatalogProducts.filter((p) => p.category !== "Statues");

    const curatedNew = pickDistinctUpToFour(
      [...statues.slice(0, 2), ...nonStatues.slice(0, 2)],
      validCatalogProducts
    );
    const newArrivalIds = new Set(curatedNew.map((p) => String(p._id)));

    const reversedCatalog = [...validCatalogProducts].reverse();
    const reversedStatues = reversedCatalog.filter((p) => p.category === "Statues");
    const reversedNonStatues = reversedCatalog.filter((p) => p.category !== "Statues");

    // Prefer non-overlapping items for Popular Devotional Items; only reuse when total catalog < 8
    const nonOverlappingPopular = pickDistinctUpToFour(
      [...reversedStatues.slice(0, 2), ...reversedNonStatues.slice(0, 2)],
      reversedCatalog,
      newArrivalIds
    );

    const curatedPopular =
      nonOverlappingPopular.length >= Math.min(4, validCatalogProducts.length)
        ? nonOverlappingPopular
        : pickDistinctUpToFour(nonOverlappingPopular, reversedCatalog);

    return {
      newArrivals: curatedNew,
      popularProducts: curatedPopular,
    };
  }, [validCatalogProducts]);

  const resolvedNewArrivalsList = useMemo(() => {
    if (homepageResolved && Array.isArray(homepageResolved.newArrivalsProducts)) {
      if (homepageResolved.newArrivalsMode === "manual") {
        return homepageResolved.newArrivalsProducts;
      }
      if (homepageResolved.newArrivalsProducts.length > 0) {
        return homepageResolved.newArrivalsProducts;
      }
    }
    return newArrivals.length > 0 ? newArrivals : MOCK_NEW_ARRIVALS;
  }, [homepageResolved, newArrivals]);

  const resolvedPopularList = useMemo(() => {
    if (homepageResolved && Array.isArray(homepageResolved.popularProducts)) {
      if (homepageResolved.popularMode === "manual") {
        return homepageResolved.popularProducts;
      }
      if (homepageResolved.popularProducts.length > 0) {
        return homepageResolved.popularProducts;
      }
    }
    return popularProducts.length > 0 ? popularProducts : MOCK_POPULAR;
  }, [homepageResolved, popularProducts]);

  const handleTouchStart = (e) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (distance > 40) {
      setCurrentSlide((prev) => (prev + 1) % coverProducts.length);
    } else if (distance < -40) {
      setCurrentSlide((prev) => (prev === 0 ? coverProducts.length - 1 : prev - 1));
    }
    setTouchStart(0);
    setTouchEnd(0);
  };

  const getProductRoute = (p) => (p?._id ? `/product/${p._id}` : "/products");

  const safeSlideIdx = currentSlide < coverProducts.length ? currentSlide : 0;
  const activeCover = coverProducts[safeSlideIdx] || coverProducts[0];
  const heroBadgeLabel = activeCover?.heroLabel || homepageResolved?.heroLabel || "Featured Product";
  const activePriceNum = parsePriceValue(activeCover?.price);
  const activeMrpNum = parsePriceValue(activeCover?.mrp);
  const coverSavings = activeMrpNum > activePriceNum ? activeMrpNum - activePriceNum : 0;
  const displayDescription = getHeroShortDescription(activeCover);
  const activeCoverSrc = getSafeImageSrc(activeCover?.img || activeCover?.image);
  const isFallbackImage =
    activeCoverSrc === FALLBACK_IMAGE || Boolean(brokenImageSrcs[activeCoverSrc]);

  const handleHeroImageError = (src) => (e) => {
    handleImageFallback(e);
    if (!src) return;
    setBrokenImageSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handlePrevSlide = () => {
    if (!carouselEnabled) return;
    setCurrentSlide((prev) => (prev === 0 ? coverProducts.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    if (!carouselEnabled) return;
    setCurrentSlide((prev) => (prev + 1) % coverProducts.length);
  };

  return (
    <div className="home-container">
      {/* ASYMMETRICAL SPLIT-LAYOUT HERITAGE HERO CARD */}
      <div className="cover-carousel-wrapper">
        <div
          className="hero-section cover-carousel-slide hero-section--redesigned"
          onTouchStart={carouselEnabled ? handleTouchStart : undefined}
          onTouchMove={carouselEnabled ? handleTouchMove : undefined}
          onTouchEnd={carouselEnabled ? handleTouchEnd : undefined}
        >
          {/* Mobile-only subtle maroon & antique-gold corner waves (hidden on desktop) */}
          <svg
            className="hero-mobile-corner-tl"
            viewBox="0 0 120 74"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M0 0 H112 C80 18 44 38 0 68 Z"
              fill="#6D121F"
            />
            <path
              d="M0 0 H82 C54 14 28 30 0 50 Z"
              fill="#540C16"
            />
            <path
              d="M112 1 C78 19 43 39 1 68"
              stroke="#C89E4C"
              strokeWidth="2.5"
            />
          </svg>
          <svg
            className="hero-mobile-corner-br"
            viewBox="0 0 190 78"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 78 C64 68 124 44 190 0 V78 Z"
              fill="#6D121F"
            />
            <path
              d="M44 78 C98 68 144 48 190 16 V78 Z"
              fill="#540C16"
            />
            <path
              d="M4 77 C64 67 124 43 189 1"
              stroke="#C89E4C"
              strokeWidth="2.5"
            />
          </svg>

          <div className="hero-left-panel" data-image-fallback={isFallbackImage ? "true" : "false"}>
            <Link to={getProductRoute(activeCover)} className="hero-left-image cover-img-box">
              <img
                key={activeCoverSrc}
                src={activeCoverSrc}
                alt={activeCover.name}
                className="cover-product-img"
                data-image-fallback={isFallbackImage ? "true" : "false"}
                onError={handleHeroImageError(activeCoverSrc)}
              />
            </Link>
          </div>

          <div className="hero-right-text">
            <div className="hero-crest-bar">
              <img
                src={fullLogo}
                alt={`${STORE_FULL_NAME} - ${STORE_LOCATION} official crest`}
                className="hero-full-logo"
              />
              <div className="hero-crest-copy">
                <div className="hero-crest-labels">
                  <span className="hero-crest-kicker">{STORE_FULL_NAME}</span>
                  <span className="hero-crest-sub">{STORE_LOCATION}</span>
                </div>
              </div>
            </div>

            <div className="hero-meta-row">
              <div className="hero-badges-left">
                <span className="hero-mode-pill">
                  <span className="hero-mobile-pill-icon" aria-hidden="true">✝</span>
                  {heroBadgeLabel}
                </span>
                {activeCover.badge && (
                  <span className="cover-badge">{activeCover.badge}</span>
                )}
              </div>
              {carouselEnabled && (
                <span className="hero-slide-counter">
                  {String(safeSlideIdx + 1).padStart(2, "0")} / {String(coverProducts.length).padStart(2, "0")}
                </span>
              )}
            </div>

            <h1 className="cover-title">{activeCover.name}</h1>
            <div className="hero-mobile-divider" aria-hidden="true">
              <span className="hero-mobile-divider-line" />
              <span className="hero-mobile-divider-ornament">✦</span>
              <span className="hero-mobile-divider-line" />
            </div>
            <p className="cover-description">{displayDescription}</p>

            <div className="cover-price-row">
              <span className="cover-price">₹{activePriceNum.toLocaleString("en-IN")}</span>
              {activeCover.mrp && activeMrpNum > activePriceNum && (
                <span className="cover-mrp">MRP ₹{activeMrpNum.toLocaleString("en-IN")}</span>
              )}
              {coverSavings > 0 && (
                <span className="cover-savings-tag">
                  Save ₹{coverSavings.toLocaleString("en-IN")}
                </span>
              )}
            </div>

            <div className="cover-action-group">
              <button
                type="button"
                className="hero-shop-btn"
                onClick={() => navigate(getProductRoute(activeCover))}
              >
                View Product{" "}
                <span className="hero-btn-arrow-desktop" aria-hidden="true">→</span>
                <span className="hero-btn-arrow-mobile" aria-hidden="true">›</span>
              </button>
              <Link to="/products" className="hero-browse-link">
                Browse Catalog
              </Link>
            </div>
          </div>
        </div>

        {/* CAROUSEL NAVIGATION CONTROLS */}
        {carouselEnabled && (
          <div className="carousel-dots-container">
            <button
              type="button"
              className="hero-nav-arrow hero-nav-arrow--prev"
              onClick={handlePrevSlide}
              aria-label="Previous featured item"
            >
              ‹
            </button>
            <div className="carousel-dots-group">
              {coverProducts.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`carousel-dot ${safeSlideIdx === idx ? "active" : ""}`}
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  aria-pressed={safeSlideIdx === idx}
                />
              ))}
            </div>
            <button
              type="button"
              className="hero-nav-arrow hero-nav-arrow--next"
              onClick={handleNextSlide}
              aria-label="Next featured item"
            >
              ›
            </button>
          </div>
        )}
      </div>

      {/* SHOP BY CATEGORY — ROUNDED MAROON-OVERLAY CARDS */}
      {categoriesList.length > 0 && (
        <section className="section" aria-labelledby="home-categories-heading">
          <h2 id="home-categories-heading" className="section-title">
            Shop By Category
          </h2>
          <div className="category-grid">
            {categoriesList.map((cat) => (
              <Link
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="category-card"
                key={cat.name}
              >
                <img
                  src={cat.img}
                  alt={cat.title}
                  className="category-thumb-img"
                  style={cat.objectPosition ? { objectPosition: cat.objectPosition } : undefined}
                  loading="lazy"
                  onError={handleImageFallback}
                />
                <div className="category-card-overlay">
                  <div className="category-card-content">
                    <h3>{cat.title}</h3>
                    <p>{cat.desc}</p>
                  </div>
                  <span className="category-arrow-circle" aria-hidden="true">→</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* NEW ARRIVALS */}
      <section className="section" aria-labelledby="home-new-arrivals-heading">
        <h2 id="home-new-arrivals-heading" className="section-title">
          New Arrivals
        </h2>
        <div className="product-grid">
          {resolvedNewArrivalsList.map((p, i) => (
            <article className="product-card" key={p._id || i}>
              <Link to={getProductRoute(p)} className="home-product-link">
                <div className="home-product-img-frame">
                  <img
                    src={getSafeImageSrc(p.image || p.img)}
                    alt={p.name}
                    loading="lazy"
                    onError={handleImageFallback}
                  />
                </div>
                <h3>{p.name}</h3>
              </Link>
              {p.price && <p className="home-product-price">₹{p.price}</p>}
              <button
                type="button"
                className="shop-btn"
                onClick={() => navigate(getProductRoute(p))}
              >
                Shop Now
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* FEATURED SELECTION (DISTINCT SECONDARY CREAM SURFACE) */}
      <section className="section section-secondary-band" aria-labelledby="home-popular-heading">
        <h2 id="home-popular-heading" className="section-title">
          Popular Devotional Items
        </h2>
        <div className="product-grid">
          {resolvedPopularList.map((p, i) => (
            <article className="product-card" key={p._id || i}>
              <Link to={getProductRoute(p)} className="home-product-link">
                <div className="home-product-img-frame">
                  <img
                    src={getSafeImageSrc(p.image || p.img)}
                    alt={p.name}
                    loading="lazy"
                    onError={handleImageFallback}
                  />
                </div>
                <h3>{p.name}</h3>
              </Link>
              {p.price && <p className="home-product-price">₹{p.price}</p>}
              <button
                type="button"
                className="shop-btn"
                onClick={() => navigate(getProductRoute(p))}
              >
                Shop Now
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* STORE CATALOG CTA */}
      <section className="offer-section">
        <h2 className="section-title gold-text">Explore Our Complete Catalog</h2>
        <p className="offer-text">
          Discover statues, rosaries, crosses, framed photos, and devotional gifts from Velankanni.
        </p>
        <Link to="/products" className="discount-shop-btn">
          Browse All Products
        </Link>
      </section>

      {/* BULK & DIRECT INQUIRY CALLOUT */}
      <section className="newsletter-section">
        <div className="newsletter-box">
          <h3>Parish, Wholesale &amp; Event Inquiries</h3>
          <p>
            Looking for bulk orders for church feasts, sacraments, or gift packs? Reach us directly for current stock and assistance.
          </p>
          <div className="inquiry-cta-row">
            <a
              href="https://wa.me/919842004217?text=Hi!%20I%20would%20like%20to%20inquire%20about%20bulk%20orders."
              target="_blank"
              rel="noopener noreferrer"
              className="subscribe-btn"
            >
              Message on WhatsApp
            </a>
            <Link to="/contact" className="inquiry-secondary-btn">
              Contact Form
            </Link>
          </div>
        </div>
      </section>

      {/* BUSINESS DETAILS */}
      <section className="business-section">
        <h2 className="section-title">About Our Store</h2>
        <p>
          {STORE_FULL_NAME} is located in
          <span className="gold-text"> Velankanni, Nagapattinam, Tamil Nadu</span>. We offer a wide collection of
          Catholic religious items including:
        </p>

        <ul className="business-list">
          <li>
            <SparkleCrossIcon size={15} className="business-check-icon" /> Ceramic, Fibre &amp; PoP Statues
          </li>
          <li>
            <SparkleCrossIcon size={15} className="business-check-icon" /> Rosaries &amp; Holy Chains
          </li>
          <li>
            <SparkleCrossIcon size={15} className="business-check-icon" /> Framed Photos &amp; Wall Hangings
          </li>
          <li>
            <SparkleCrossIcon size={15} className="business-check-icon" /> Candle Stands, Crosses &amp; Car Stands
          </li>
          <li>
            <SparkleCrossIcon size={15} className="business-check-icon" /> Devotional Gifts &amp; Prayer Books
          </li>
        </ul>

        <p className="business-note">Bulk orders available for churches, shops, and parish events.</p>

        <div className="contact-buttons">
          <a
            href="https://wa.me/919842004217?text=Hi!%20I%20want%20to%20know%20more%20about%20your%20products."
            className="contact-btn wa"
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <a href="tel:+919597580853" className="contact-btn call">
            Call Us
          </a>
          <a
            href="https://www.instagram.com/sri_gayathri_religious"
            className="contact-btn insta"
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram
          </a>
        </div>
      </section>
    </div>
  );
};

export default Home;
