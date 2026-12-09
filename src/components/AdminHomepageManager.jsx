import React, { useEffect, useState, useContext, useMemo, useCallback } from "react";
import API from "../api";
import { ModalContext } from "../context/ModalContext";
import { getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
import {
  HERO_MODE_OPTIONS,
  DEFAULT_HOMEPAGE_CATEGORIES,
  parsePriceValue,
  getHeroShortDescription,
  resolveCategoryDisplay,
} from "../utils/homepageDefaults";

export default function AdminHomepageManager() {
  const { showAlert, showConfirm } = useContext(ModalContext);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [productSearch, setProductSearch] = useState("");

  const [heroMode, setHeroMode] = useState("featured");
  const [featuredProductId, setFeaturedProductId] = useState("");
  const [heroLabel, setHeroLabel] = useState("Featured Product");
  const [carouselEnabled, setCarouselEnabled] = useState(true);
  const [slideCount, setSlideCount] = useState(6);
  const [categories, setCategories] = useState(DEFAULT_HOMEPAGE_CATEGORIES);

  const [publishedInfo, setPublishedInfo] = useState({ updatedAt: null, popularityMeta: null });
  const [previewData, setPreviewData] = useState(null);
  const [previewSlideIndex, setPreviewSlideIndex] = useState(0);
  const [validationError, setValidationError] = useState("");

  const syncFormFromServer = useCallback((settings, resolved) => {
    if (settings) {
      setHeroMode(settings.heroMode || "featured");
      setFeaturedProductId(settings.featuredProductId || "");
      setHeroLabel(settings.heroLabel || "Featured Product");
      setCarouselEnabled(typeof settings.carouselEnabled === "boolean" ? settings.carouselEnabled : true);
      setSlideCount(Number(settings.slideCount) || 6);
      setCategories(
        Array.isArray(settings.categories) && settings.categories.length > 0
          ? settings.categories
          : DEFAULT_HOMEPAGE_CATEGORIES
      );
      setPublishedInfo({
        updatedAt: settings.updatedAt || null,
        popularityMeta: resolved?.popularityMeta || null,
      });
    }
    if (resolved) {
      setPreviewData(resolved);
      setPreviewSlideIndex(0);
    }
  }, []);

  const fetchHomepageAdminConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get("/homepage/admin");
      const data = res?.data || {};
      setCatalogProducts(Array.isArray(data.products) ? data.products : []);
      syncFormFromServer(data.settings, data.resolved);
      setValidationError("");
    } catch (err) {
      console.error("Failed to load homepage admin config:", err);
      setValidationError(err.response?.data?.message || "Failed to load Homepage Management settings.");
    } finally {
      setLoading(false);
    }
  }, [syncFormFromServer]);

  useEffect(() => {
    fetchHomepageAdminConfig();
  }, [fetchHomepageAdminConfig]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return catalogProducts;
    return catalogProducts.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.subcategory?.toLowerCase().includes(q)
    );
  }, [catalogProducts, productSearch]);

  const selectedFeaturedProduct = useMemo(
    () => catalogProducts.find((p) => String(p._id) === String(featuredProductId)) || null,
    [catalogProducts, featuredProductId]
  );

  const handleModeChange = (nextMode) => {
    setHeroMode(nextMode);
    setValidationError("");
    const currentIsDefault = HERO_MODE_OPTIONS.some(
      (opt) => opt.defaultLabel.toLowerCase() === heroLabel.trim().toLowerCase()
    );
    if (currentIsDefault || !heroLabel.trim()) {
      const targetOpt = HERO_MODE_OPTIONS.find((opt) => opt.value === nextMode);
      if (targetOpt) setHeroLabel(targetOpt.defaultLabel);
    }
  };

  const toggleCategoryVisibility = (categoryName) => {
    setCategories((prev) =>
      prev.map((cat) =>
        cat.category === categoryName ? { ...cat, visible: !cat.visible } : cat
      )
    );
  };

  const moveCategory = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    setCategories((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next.map((item, idx) => ({ ...item, order: idx }));
    });
  };

  const buildPayload = () => ({
    heroMode,
    featuredProductId: featuredProductId || null,
    heroLabel: heroLabel.trim(),
    carouselEnabled: Boolean(carouselEnabled),
    slideCount: Number(slideCount),
    categories: categories.map((cat, idx) => ({
      category: cat.category,
      visible: Boolean(cat.visible),
      order: idx,
    })),
  });

  const handlePreview = async () => {
    setValidationError("");
    try {
      setBusyAction("preview");
      const res = await API.post("/homepage/admin/preview", buildPayload());
      setPreviewData(res.data?.resolved || null);
      setPreviewSlideIndex(0);
    } catch (err) {
      const msg = err.response?.data?.message || "Could not generate homepage preview.";
      setValidationError(msg);
      showAlert({ title: "Preview Validation Error", message: msg, type: "error" });
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveAndPublish = async () => {
    setValidationError("");
    try {
      setBusyAction("save");
      const res = await API.put("/homepage/admin", buildPayload());
      syncFormFromServer(res.data?.settings, res.data?.resolved);
      showAlert({
        title: "Homepage Published",
        message: res.data?.message || "Homepage settings saved and published.",
        type: "success",
      });
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to save homepage settings.";
      setValidationError(msg);
      showAlert({ title: "Save Failed", message: msg, type: "error" });
    } finally {
      setBusyAction("");
    }
  };

  const handleRestoreDefaults = () => {
    showConfirm({
      title: "Restore Default Homepage Settings",
      message:
        "Reset hero display mode, slide settings, and homepage category visibility back to the default store layout?",
      confirmText: "Restore Defaults",
      cancelText: "Keep Current",
      onConfirm: async () => {
        try {
          setBusyAction("reset");
          const res = await API.post("/homepage/admin/reset");
          syncFormFromServer(res.data?.settings, res.data?.resolved);
          showAlert({
            title: "Defaults Restored",
            message: res.data?.message || "Homepage settings restored to defaults.",
            type: "success",
          });
        } catch (err) {
          showAlert({
            title: "Reset Failed",
            message: err.response?.data?.message || "Unable to restore defaults.",
            type: "error",
          });
        } finally {
          setBusyAction("");
        }
      },
    });
  };

  if (loading) {
    return (
      <section className="homepage-manager-section" aria-label="Homepage Management">
        <div className="hm-loading-card">
          <div className="auth-loader" />
          <p>Loading Homepage Management configuration...</p>
        </div>
      </section>
    );
  }

  const activePreviewSlide = previewData?.heroSlides?.[previewSlideIndex] || previewData?.heroSlides?.[0] || null;
  const previewPriceNum = parsePriceValue(activePreviewSlide?.price);
  const previewMrpNum = parsePriceValue(activePreviewSlide?.mrp);
  const previewSavings = previewMrpNum > previewPriceNum ? previewMrpNum - previewPriceNum : 0;

  return (
    <section className="homepage-manager-section" aria-label="Homepage Management">
      <div className="hm-top-bar">
        <div>
          <h2>Homepage Management</h2>
          <p>
            Configure the public homepage hero spotlight, carousel behavior, and category visibility
            without modifying catalog inventory.
          </p>
        </div>
        {publishedInfo.updatedAt && (
          <span className="hm-published-stamp">
            Last published: {new Date(publishedInfo.updatedAt).toLocaleString()}
          </span>
        )}
      </div>

      {validationError && (
        <div className="hm-error-banner" role="alert">
          {validationError}
        </div>
      )}

      <div className="hm-layout-grid">
        {/* LEFT COLUMN: CONFIGURATION CONTROLS */}
        <div className="hm-controls-col">
          {/* HERO DISPLAY MODE */}
          <div className="hm-card">
            <h3>1. Hero Display Mode</h3>
            <div className="hm-mode-list" role="radiogroup" aria-label="Hero display mode">
              {HERO_MODE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`hm-mode-option ${heroMode === opt.value ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="heroMode"
                    value={opt.value}
                    checked={heroMode === opt.value}
                    onChange={() => handleModeChange(opt.value)}
                  />
                  <div>
                    <strong>{opt.title}</strong>
                    <p>{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>

            {heroMode === "featured" && (
              <div className="hm-product-picker">
                <label className="admin-field-label" htmlFor="hm-featured-search">
                  Search &amp; Select Featured Product
                </label>
                <input
                  id="hm-featured-search"
                  type="search"
                  className="hm-search-input"
                  placeholder="Search active products by name or category..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                />

                {selectedFeaturedProduct ? (
                  <div className="hm-selected-chip">
                    <img
                      src={getSafeImageSrc(selectedFeaturedProduct.image)}
                      alt={selectedFeaturedProduct.name}
                      onError={handleImageFallback}
                    />
                    <div>
                      <strong>{selectedFeaturedProduct.name}</strong>
                      <span>
                        ₹{selectedFeaturedProduct.price} · {selectedFeaturedProduct.category} · Stock:{" "}
                        {selectedFeaturedProduct.stock}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="hm-clear-pick-btn"
                      onClick={() => setFeaturedProductId("")}
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <p className="hm-helper-note">
                    No manual product selected yet — select a product below or leave clear for newest store catalog default.
                  </p>
                )}

                <div className="hm-product-list" role="listbox" aria-label="Available catalog products">
                  {filteredProducts.length === 0 ? (
                    <p className="hm-empty-products">No matching active products found.</p>
                  ) : (
                    filteredProducts.slice(0, 40).map((product) => {
                      const isPicked = String(product._id) === String(featuredProductId);
                      return (
                        <button
                          key={product._id}
                          type="button"
                          role="option"
                          aria-selected={isPicked}
                          className={`hm-product-pick-row ${isPicked ? "active" : ""}`}
                          onClick={() => setFeaturedProductId(product._id)}
                        >
                          <img
                            src={getSafeImageSrc(product.image)}
                            alt={product.name}
                            onError={handleImageFallback}
                          />
                          <div className="hm-product-pick-meta">
                            <span className="hm-pick-name">{product.name}</span>
                            <span className="hm-pick-sub">
                              ₹{product.price} · {product.category}
                            </span>
                          </div>
                          <span className="hm-pick-tag">{isPicked ? "Selected" : "Choose"}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {heroMode === "popular" && (previewData?.popularityMeta || publishedInfo.popularityMeta) && (
              <div className="hm-info-notice">
                <strong>Sales Data Status:</strong>{" "}
                {(previewData?.popularityMeta || publishedInfo.popularityMeta).message}
              </div>
            )}
          </div>

          {/* HERO CAROUSEL & LABEL SETTINGS */}
          <div className="hm-card">
            <h3>2. Hero Label &amp; Carousel Settings</h3>

            <div className="admin-form-field">
              <label className="admin-field-label" htmlFor="hm-hero-label">
                Hero Section Label
              </label>
              <input
                id="hm-hero-label"
                type="text"
                maxLength={60}
                value={heroLabel}
                onChange={(e) => setHeroLabel(e.target.value)}
                placeholder="e.g. Featured Product, New Arrival, Popular Product"
              />
            </div>

            <div className="hm-settings-row">
              <label className="hm-checkbox-label">
                <input
                  type="checkbox"
                  checked={carouselEnabled}
                  onChange={(e) => setCarouselEnabled(e.target.checked)}
                />
                <span>Enable Hero Carousel</span>
              </label>

              <div className="admin-form-field hm-slide-count-field">
                <label className="admin-field-label" htmlFor="hm-slide-count">
                  Number of Slides
                </label>
                <input
                  id="hm-slide-count"
                  type="number"
                  min={1}
                  max={10}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                />
              </div>
            </div>
          </div>

          {/* CATEGORY VISIBILITY & ORDERING */}
          <div className="hm-card">
            <h3>3. Homepage Categories</h3>
            <p className="hm-helper-note">
              Toggle categories visible on the homepage and adjust display order. Hiding a category
              only removes it from the homepage and never deletes products or catalog categories.
            </p>

            <div className="hm-category-list">
              {categories.map((cat, idx) => (
                <div className="hm-category-row" key={cat.category}>
                  <label className="hm-checkbox-label">
                    <input
                      type="checkbox"
                      checked={Boolean(cat.visible)}
                      onChange={() => toggleCategoryVisibility(cat.category)}
                      aria-label={`Show ${cat.category} on homepage`}
                    />
                    <span className="hm-cat-name">{cat.category}</span>
                  </label>

                  <div className="hm-cat-order-actions">
                    <button
                      type="button"
                      className="hm-order-btn"
                      onClick={() => moveCategory(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${cat.category} up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="hm-order-btn"
                      onClick={() => moveCategory(idx, 1)}
                      disabled={idx === categories.length - 1}
                      aria-label={`Move ${cat.category} down`}
                    >
                      ↓
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* WORKFLOW ACTIONS */}
          <div className="hm-actions-bar">
            <button
              type="button"
              className="hm-btn-secondary"
              onClick={handlePreview}
              disabled={Boolean(busyAction)}
            >
              {busyAction === "preview" ? "Generating Preview..." : "Preview Changes"}
            </button>
            <button
              type="button"
              className="hm-btn-primary"
              onClick={handleSaveAndPublish}
              disabled={Boolean(busyAction)}
            >
              {busyAction === "save" ? "Publishing..." : "Save & Publish"}
            </button>
            <button
              type="button"
              className="hm-btn-ghost"
              onClick={handleRestoreDefaults}
              disabled={Boolean(busyAction)}
            >
              Restore Defaults
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE HOMEPAGE PREVIEW */}
        <div className="hm-preview-col">
          <div className="hm-card hm-preview-card">
            <div className="hm-preview-header">
              <h3>Live Storefront Preview</h3>
              <span>
                Mode: <strong>{heroMode}</strong> ·{" "}
                {previewData?.carouselEnabled
                  ? `${previewData?.heroSlides?.length || 0} slide(s)`
                  : "Single Spotlight"}
              </span>
            </div>

            {activePreviewSlide ? (
              <div className="hm-mini-hero-preview">
                <div className="hm-mini-hero-media">
                  <div className="hm-mini-hero-mat">
                    <img
                      src={getSafeImageSrc(activePreviewSlide.image)}
                      alt={activePreviewSlide.name}
                      onError={handleImageFallback}
                    />
                  </div>
                </div>
                <div className="hm-mini-hero-body">
                  <div className="hm-mini-hero-top">
                    <span className="hm-mini-hero-pill">{previewData?.heroLabel || heroLabel}</span>
                    {previewData?.heroSlides?.length > 1 && (
                      <span className="hm-mini-counter">
                        {String(previewSlideIndex + 1).padStart(2, "0")} /{" "}
                        {String(previewData.heroSlides.length).padStart(2, "0")}
                      </span>
                    )}
                  </div>
                  <h4>{activePreviewSlide.name}</h4>
                  <p className="hm-mini-desc">{getHeroShortDescription(activePreviewSlide)}</p>
                  <div className="hm-mini-price-row">
                    <strong>₹{activePreviewSlide.price}</strong>
                    {previewMrpNum > previewPriceNum && (
                      <span className="hm-mini-mrp">MRP ₹{activePreviewSlide.mrp}</span>
                    )}
                    {previewSavings > 0 && (
                      <span className="hm-mini-save">Save ₹{previewSavings.toLocaleString("en-IN")}</span>
                    )}
                  </div>
                  {previewData?.heroSlides?.length > 1 && (
                    <div className="hm-mini-nav">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewSlideIndex((prev) =>
                            prev === 0 ? previewData.heroSlides.length - 1 : prev - 1
                          )
                        }
                        aria-label="Previous preview slide"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewSlideIndex((prev) => (prev + 1) % previewData.heroSlides.length)
                        }
                        aria-label="Next preview slide"
                      >
                        ›
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="hm-helper-note">
                No active catalog slides resolved yet for this preview.
              </p>
            )}

            <h4 className="hm-preview-cats-heading">
              Visible Categories ({previewData?.categories?.length || 0})
            </h4>
            <div className="hm-preview-cats-grid">
              {(previewData?.categories || []).map((entry) => {
                const display = resolveCategoryDisplay(entry);
                return (
                  <div className="hm-preview-cat-tile" key={display.name}>
                    <img
                      src={display.img}
                      alt={display.title}
                      style={{ objectPosition: display.objectPosition }}
                      onError={handleImageFallback}
                    />
                    <div className="hm-preview-cat-overlay">
                      <span>{display.title}</span>
                      <span aria-hidden="true">→</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
