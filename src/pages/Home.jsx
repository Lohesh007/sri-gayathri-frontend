// src/pages/Home.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCatalog } from "../context/CatalogContext";
import { STORE_NAME, getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
import { SparkleCrossIcon } from "../components/Icons";
import "../styles/Home.css";

import logo from "../assets/logo.png";

const TEST_PRODUCT_PATTERN = /^test(\s+product)?$/i;

const CATEGORY_MATCHERS = {
  Rosaries: /rosary|bracelet|chaplet/i,
  Statues: /statue|velankanni|joseph|jesus|mary|antony|family/i,
  Photos: /photo|print|frame|picture/i,
  Cross: /cross|crucifix/i,
  Keychain: /keychain|key/i,
  Others: /candle|stand|book|kit|holder|box|incense|lamp/i,
};

const isValidCatalogProduct = (product) =>
  Boolean(
    product &&
      product._id &&
      typeof product.name === "string" &&
      product.name.trim() &&
      !TEST_PRODUCT_PATTERN.test(product.name.trim()) &&
      typeof product.image === "string" &&
      product.image.trim()
  );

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

const pickCategoryImage = (categoryName, catalogProducts, fallbackImg) => {
  const matches = catalogProducts.filter((p) => p.category === categoryName);
  if (matches.length === 0) return fallbackImg;
  const matcher = CATEGORY_MATCHERS[categoryName];
  const preferred = matcher ? matches.find((p) => matcher.test(p.name)) : null;
  return getSafeImageSrc((preferred || matches[0]).image);
};

const Home = () => {
  const navigate = useNavigate();
  const { products } = useCatalog();
  const [currentSlide, setCurrentSlide] = useState(0);

  // Touch swipe state for mobile cover carousel
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  // Featured cover carousel items
  const coverProducts = [
    {
      img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791439735/fu7etcqbwf0hjewkhowz.jpg",
      name: "Our Lady of Velankanni Statue (30 Inches)",
      price: "7,500",
      mrp: "8,500",
      badge: "30 Inch Fibre Statue",
      _id: "6ac73378d5e5999623b13798",
    },
    {
      img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791439845/fumps9plzpepjwh9vusk.jpg",
      name: "Our Lady of Velankanni Statue (24 Inches)",
      price: "5,500",
      mrp: "6,200",
      badge: "24 Inch Radium Statue",
      _id: "6ac733e6d5e5999623b1379d",
    },
    {
      img: "https://res.cloudinary.com/dontth6xt/image/upload/v1790836812/oect0gsmzmlehgysknz1.png",
      name: "Holy Family Statue (16 Inches)",
      price: "2,400",
      mrp: "2,900",
      badge: "White Holy Family",
      _id: "6abe004d4fa9600f854e9153",
    },
    {
      img: "https://res.cloudinary.com/dontth6xt/image/upload/v1790836774/vlokcmeyjj3au3sgucwl.png",
      name: "Sacred Heart of Jesus Statue (12 Inches)",
      price: "1,200",
      mrp: "1,500",
      badge: "12 Inch Statue",
      _id: "6abe00274fa9600f854e9145",
    },
    {
      img: "https://res.cloudinary.com/dontth6xt/image/upload/v1790842066/qiuaepy4kg8cqympd7n7.jpg",
      name: "Navy Blue Glossy Finish Chain Rosary",
      price: "250",
      mrp: "350",
      badge: "Chain Rosary",
      _id: "6abe14d3d5e5999623b13532",
    },
    {
      img: "https://res.cloudinary.com/dontth6xt/image/upload/v1791272632/updljenhl9jtonnmel6x.jpg",
      name: "Double-Side Car Stand (Umbrella Type)",
      price: "300",
      mrp: "380",
      badge: "Car Stand",
      _id: "6ac4a6bdd5e5999623b136ec",
    },
  ];

  // Category-matched store fallbacks while catalog is loading or unavailable
  const mockNewArrivals = [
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

  const mockPopular = [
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

  const validCatalogProducts = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    const seenIds = new Set();
    const valid = [];
    for (const item of products) {
      if (!isValidCatalogProduct(item)) continue;
      const id = String(item._id);
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      valid.push(item);
    }
    return valid;
  }, [products]);

  const categoriesList = useMemo(
    () => [
      {
        name: "Rosaries",
        icon: "✦",
        desc: "Thread, wood, 10 bead & chain rosaries",
        img: pickCategoryImage(
          "Rosaries",
          validCatalogProducts,
          "https://res.cloudinary.com/dontth6xt/image/upload/v1790842066/qiuaepy4kg8cqympd7n7.jpg"
        ),
      },
      {
        name: "Statues",
        icon: "✝",
        desc: "Ceramic, fibre, PoP & radium statues",
        img: pickCategoryImage(
          "Statues",
          validCatalogProducts,
          "https://res.cloudinary.com/dontth6xt/image/upload/v1791439939/mpbsnlol1uf78q6r7kun.jpg"
        ),
      },
      {
        name: "Photos",
        icon: "◈",
        desc: "Framed wall photos & holy pictures",
        img: pickCategoryImage(
          "Photos",
          validCatalogProducts,
          "https://res.cloudinary.com/dontth6xt/image/upload/v1791440372/l8f6yfnnyy6xfppfvfgt.jpg"
        ),
      },
      {
        name: "Cross",
        icon: "✚",
        desc: "Altar standing and wall crucifixes",
        img: pickCategoryImage(
          "Cross",
          validCatalogProducts,
          "https://res.cloudinary.com/dontth6xt/image/upload/v1790836986/tjuqos0vbp05ilfcgi7d.jpg"
        ),
      },
      {
        name: "Keychain",
        icon: "◉",
        desc: "Devotional keychains & holy pendants",
        img: pickCategoryImage(
          "Keychain",
          validCatalogProducts,
          "https://res.cloudinary.com/dontth6xt/image/upload/v1791788942/xkzlc5yjkwdsps7jumsx.jpg"
        ),
      },
      {
        name: "Others",
        icon: "◆",
        desc: "Car stands, candle stands, prayer books & gifts",
        img: pickCategoryImage(
          "Others",
          validCatalogProducts,
          "https://res.cloudinary.com/dontth6xt/image/upload/v1796269959/sri-gayathri-products/tosz0mc1mmbxnxhf9unz.jpg"
        ),
      },
    ],
    [validCatalogProducts]
  );

  // Auto-advance cover slide unless reduced motion is enabled
  useEffect(() => {
    if (coverProducts.length === 0) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReducedMotion) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % coverProducts.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [coverProducts.length]);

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

  const activeCover = coverProducts[currentSlide];

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev === 0 ? coverProducts.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % coverProducts.length);
  };

  return (
    <div className="home-container">
      {/* EDITORIAL BOUTIQUE HERO CARD */}
      <div className="cover-carousel-wrapper">
        <div
          className="hero-section cover-carousel-slide"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Link to={getProductRoute(activeCover)} className="hero-left-image cover-img-box">
            <img
              src={getSafeImageSrc(activeCover.img)}
              alt={activeCover.name}
              className="cover-product-img"
              onError={handleImageFallback}
            />
          </Link>

          <div className="hero-right-text">
            <div className="hero-brand-tagline">
              <img src={logo} alt={`${STORE_NAME} logo`} className="hero-mini-logo" />
              <span>{STORE_NAME} · Velankanni</span>
            </div>

            <div className="hero-meta-row">
              <span className="cover-badge">{activeCover.badge}</span>
              <span className="hero-slide-counter">
                0{currentSlide + 1} / 0{coverProducts.length}
              </span>
            </div>

            <h1 className="cover-title">{activeCover.name}</h1>

            <div className="cover-price-row">
              <span className="cover-price">₹{activeCover.price}</span>
              {activeCover.mrp && <span className="cover-mrp">MRP ₹{activeCover.mrp}</span>}
            </div>

            <div className="cover-action-group">
              <button
                type="button"
                className="hero-shop-btn"
                onClick={() => navigate(getProductRoute(activeCover))}
              >
                View Product →
              </button>
              <Link to="/products" className="hero-browse-link">
                Browse Catalog
              </Link>
            </div>
          </div>
        </div>

        {/* CAROUSEL NAVIGATION CONTROLS */}
        <div className="carousel-dots-container">
          <button
            type="button"
            className="hero-nav-arrow"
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
                className={`carousel-dot ${currentSlide === idx ? "active" : ""}`}
                onClick={() => setCurrentSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
                aria-pressed={currentSlide === idx}
              />
            ))}
          </div>
          <button
            type="button"
            className="hero-nav-arrow"
            onClick={handleNextSlide}
            aria-label="Next featured item"
          >
            ›
          </button>
        </div>
      </div>

      {/* SHOP BY CATEGORY */}
      <section className="section" aria-labelledby="home-categories-heading">
        <h2 id="home-categories-heading" className="section-title">
          Shop By Category
        </h2>
        <div className="category-grid">
          {categoriesList.map((cat, i) => (
            <Link
              to={`/products?category=${encodeURIComponent(cat.name)}`}
              className="category-card"
              key={i}
            >
              <div className="category-thumb-frame">
                <img
                  src={cat.img}
                  alt={cat.name}
                  className="category-thumb-img"
                  loading="lazy"
                  onError={handleImageFallback}
                />
              </div>
              <div className="category-card-content">
                <h3>{cat.name}</h3>
                <p>{cat.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="section" aria-labelledby="home-new-arrivals-heading">
        <h2 id="home-new-arrivals-heading" className="section-title">
          New Arrivals
        </h2>
        <div className="product-grid">
          {(newArrivals.length > 0 ? newArrivals : mockNewArrivals).map((p, i) => (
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
          {(popularProducts.length > 0 ? popularProducts : mockPopular).map((p, i) => (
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
          {STORE_NAME} is located in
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
