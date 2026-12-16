// src/pages/ProductDetails.jsx
import React, { useEffect, useMemo, useRef, useState, useContext } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import API from "../api";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { useCatalog } from "../context/CatalogContext";
import {
  extractIndianPincode,
  formatCategoryLabel,
  formatProductDescription,
  getSafeImageSrc,
  handleImageFallback,
  isStorefrontVisibleProduct,
  isValidIndianPincode,
} from "../utils/productHelpers";
import {
  DELIVERY_ZONE_GUIDES,
  ESTIMATED_DELIVERY_DISCLAIMER,
  formatDeliveryEstimateSummary,
  validateFallbackLocation,
} from "../utils/deliveryZones";
import DeliveryLocationFallback from "../components/DeliveryLocationFallback";
import {
  TruckIcon,
  ShieldCheckIcon,
  LockIcon,
  PhoneIcon,
  StarIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  MapPinIcon,
} from "../components/Icons";
import "../styles/productdetails.css";

const ProductDetails = () => {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const navigate = useNavigate();
  const { user, token, setCartCount } = useContext(AuthContext);
  const { showAlert, showConfirm } = useContext(ModalContext);
  const { products: catalogProducts, loadCatalog } = useCatalog({ autoFetch: false });

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [qty, setQty] = useState(1);
  const [pincodeInput, setPincodeInput] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [showLocationFallback, setShowLocationFallback] = useState(false);
  const [zoneCatalog, setZoneCatalog] = useState(null);
  const [deliveryState, setDeliveryState] = useState({ status: "idle", data: null, error: "" });
  const estimateCacheRef = useRef(new Map());
  const hasEditedPincodeRef = useRef(false);
  const prefilledUserKeyRef = useRef("");
  const wasAuthenticatedRef = useRef(Boolean(user?._id || user?.id || user?.email));
  const lookupSeqRef = useRef(0);
  const pincodeInputRef = useRef(null);

  useEffect(() => {
    const userKey = user?._id || user?.id || user?.email || "";
    if (!userKey) {
      if (wasAuthenticatedRef.current) {
        wasAuthenticatedRef.current = false;
        prefilledUserKeyRef.current = "";
        hasEditedPincodeRef.current = false;
        lookupSeqRef.current += 1;
        setPincodeInput("");
        setSelectedState("");
        setSelectedDistrict("");
        setShowLocationFallback(false);
        setDeliveryState({ status: "idle", data: null, error: "" });
      }
      return;
    }

    wasAuthenticatedRef.current = true;
    if (hasEditedPincodeRef.current || prefilledUserKeyRef.current === userKey) {
      return;
    }
    const savedPin = user?.pincode || extractIndianPincode(user?.address || "");
    if (savedPin) {
      prefilledUserKeyRef.current = userKey;
      setPincodeInput(savedPin);
    }
  }, [user]);

  const resetDeliveryEstimateState = () => {
    lookupSeqRef.current += 1;
    setDeliveryState({ status: "idle", data: null, error: "" });
  };

  const handlePincodeInputChange = (e) => {
    hasEditedPincodeRef.current = true;
    const sanitized = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPincodeInput(sanitized);
    if (sanitized !== pincodeInput) {
      resetDeliveryEstimateState();
    }
  };

  const handleClearPincode = () => {
    hasEditedPincodeRef.current = true;
    setPincodeInput("");
    setSelectedState("");
    setSelectedDistrict("");
    setShowLocationFallback(false);
    resetDeliveryEstimateState();
    pincodeInputRef.current?.focus?.();
  };

  const ensureZoneCatalog = async () => {
    if (zoneCatalog) return;
    try {
      const res = await API.get("/orders/delivery-zones");
      if (res?.data && res.data.districtsByState) {
        setZoneCatalog(res.data);
      }
    } catch {
      // Static state list and default district fallback remain active offline
    }
  };

  const runDeliveryLookup = async ({ pincode = "", state = "", district = "" }) => {
    const lookupSeq = lookupSeqRef.current + 1;
    lookupSeqRef.current = lookupSeq;
    const cacheKey = `${pincode}|${state}|${district}`;
    const cached = estimateCacheRef.current.get(cacheKey);
    if (cached) {
      setDeliveryState({ status: "ready", data: cached, error: "" });
      return;
    }

    try {
      setDeliveryState({ status: "loading", data: null, error: "" });
      const payload = {};
      if (pincode) payload.pincode = pincode;
      if (state) payload.state = state;
      if (district) payload.district = district;

      const res = await API.post("/orders/delivery-estimate", payload);
      if (lookupSeqRef.current !== lookupSeq) return;
      const data = res?.data || null;
      if (data?.available) {
        estimateCacheRef.current.set(cacheKey, data);
        if (!state && data?.source !== "state_district_fallback" && data?.source !== "state_district_selection") {
          setSelectedState("");
          setSelectedDistrict("");
          setShowLocationFallback(false);
        }
      } else if (data?.canSelectLocationFallback) {
        setShowLocationFallback(true);
        ensureZoneCatalog();
      }
      setDeliveryState({ status: "ready", data, error: "" });
    } catch (err) {
      if (lookupSeqRef.current !== lookupSeq) return;
      setShowLocationFallback(true);
      ensureZoneCatalog();
      const errData = err?.response?.data;
      const reason = errData?.reason;
      if (
        err?.response?.status === 400 ||
        reason === "INVALID_DISTRICT" ||
        reason === "INVALID_STATE" ||
        reason === "INVALID_PINCODE"
      ) {
        setDeliveryState({
          status: "invalid",
          data: null,
          error:
            errData?.message ||
            "Please provide a valid Indian PIN code or State/District combination.",
        });
        return;
      }
      setDeliveryState({
        status: "ready",
        data: errData || {
          available: false,
          canSelectLocationFallback: true,
          message:
            "Delivery timeframe is currently unavailable for this location. You can still continue checkout without an estimate.",
        },
        error: "",
      });
    }
  };

  const handleFallbackStateChange = (nextState) => {
    setSelectedState(nextState);
    setSelectedDistrict("");
    setDeliveryState((prev) =>
      prev.status === "invalid" ? { status: "idle", data: null, error: "" } : prev
    );
  };

  const handleFallbackDistrictChange = (nextDistrict) => {
    setSelectedDistrict(nextDistrict);
    setDeliveryState((prev) =>
      prev.status === "invalid" ? { status: "idle", data: null, error: "" } : prev
    );
  };

  const checkDeliveryByPincode = async (e) => {
    e.preventDefault();
    const cleanPin = String(pincodeInput || "").trim();
    if (!isValidIndianPincode(cleanPin)) {
      setShowLocationFallback(true);
      ensureZoneCatalog();
      setDeliveryState({
        status: "invalid",
        data: null,
        error: "Please enter a valid 6-digit Indian PIN code or select your State & District below.",
      });
      return;
    }

    await runDeliveryLookup({ pincode: cleanPin });
  };

  const checkDeliveryByLocation = async () => {
    const validation = validateFallbackLocation({
      state: selectedState,
      district: selectedDistrict,
      districtsByState: zoneCatalog?.districtsByState,
    });
    if (!validation.valid) {
      setDeliveryState({
        status: "invalid",
        data: null,
        error: validation.error,
      });
      return;
    }
    const cleanPin = String(pincodeInput || "").trim();
    await runDeliveryLookup({
      pincode: isValidIndianPincode(cleanPin) ? cleanPin : "",
      state: selectedState,
      district: selectedDistrict,
    });
  };

  // Touch swipe state for mobile slideshow
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  useEffect(() => {
    window.scrollTo(0, 0);
    setActiveImgIndex(0);
    setQty(1);
    lookupSeqRef.current += 1;
    setDeliveryState((prev) => (prev.status === "loading" ? { status: "idle", data: null, error: "" } : prev));
    let active = true;

    const fetchProduct = async () => {
      try {
        setLoading(true);
        setLoadError(false);
        const res = await API.get(`/products/${id}`);
        if (!active) return;
        if (res?.data && res.data._id) {
          setP(res.data);
          loadCatalog();
        } else {
          setP(null);
          setLoadError(true);
        }
      } catch (err) {
        console.error("Failed to load product details:", err);
        if (!active) return;
        setP(null);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProduct();
    return () => {
      active = false;
    };
  }, [id, loadCatalog]);

  // Compute deterministic up to 6 visible similar products (excluding test/inactive items)
  const similarProducts = useMemo(() => {
    if (!p || !Array.isArray(catalogProducts) || catalogProducts.length === 0) {
      return [];
    }
    const visibleCatalog = catalogProducts.filter(isStorefrontVisibleProduct);
    const TARGET_COUNT = 6;
    const sameCategory = visibleCatalog.filter(
      (item) => item._id !== p._id && item.category === p.category
    );
    if (sameCategory.length >= TARGET_COUNT) {
      return sameCategory.slice(0, TARGET_COUNT);
    }
    const usedIds = new Set([p._id, ...sameCategory.map((item) => item._id)]);
    const otherItems = visibleCatalog.filter((item) => !usedIds.has(item._id));
    return [...sameCategory, ...otherItems].slice(0, TARGET_COUNT);
  }, [p, catalogProducts]);

  const addToCart = async () => {
    if (!token) {
      navigate("/login");
      return;
    }

    showConfirm({
      title: "Add to Cart",
      message: `Do you want to add ${qty} x "${p.name}" to your cart?`,
      type: "info",
      confirmText: "Yes, Add",
      onConfirm: async () => {
        try {
          await API.post(
            "/cart/add",
            {
              productId: p._id,
              name: p.name,
              image: p.image,
              quantity: qty,
            },
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );

          setCartCount((prev) => prev + qty);
          showAlert({
            title: "Success",
            message: `${qty} item(s) added to cart!`,
            type: "success",
            onConfirm: () => navigate("/cart"),
          });
        } catch (err) {
          console.error("Add to cart error:", err);
          showAlert({
            title: "Error",
            message: err.response?.data?.message || "Failed to add item",
            type: "error",
          });
        }
      },
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await API.post(
        `/products/${id}/reviews`,
        { rating: newRating, comment: newComment },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setP(res.data.product);
      setNewComment("");
      setNewRating(5);
      showAlert({
        title: "Success",
        message: "Review submitted successfully!",
        type: "success",
      });
    } catch (err) {
      console.error("Submit review error:", err);
      showAlert({
        title: "Error",
        message: err.response?.data?.message || "Failed to submit review",
        type: "error",
      });
    }
  };

  const handleTouchStart = (e) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (allImagesCount) => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (distance > 40) {
      setActiveImgIndex((prev) => (prev === allImagesCount - 1 ? 0 : prev + 1));
    } else if (distance < -40) {
      setActiveImgIndex((prev) => (prev === 0 ? allImagesCount - 1 : prev - 1));
    }
    setTouchStart(0);
    setTouchEnd(0);
  };

  const renderStars = (rating) => {
    const fullStars = Math.round(rating);
    return Array.from({ length: 5 }, (_, idx) => {
      const i = idx + 1;
      return (
        <span key={i} className={i <= fullStars ? "star-gold" : "star-gray"} aria-hidden="true">
          <StarIcon size={14} filled={i <= fullStars} />
        </span>
      );
    });
  };

  if (loading) {
    return <div className="details-loading-spinner">Loading product details...</div>;
  }

  if (loadError || !p) {
    return (
      <div className="details-error-card">
        <AlertCircleIcon size={44} />
        <h1>Product Not Found</h1>
        <p>
          The requested item could not be loaded or is no longer available in our catalog.
        </p>
        <Link to="/products" className="details-back-btn">
          <ArrowLeftIcon size={16} /> Browse Products
        </Link>
      </div>
    );
  }

  const rawImages =
    p.images && p.images.length > 0
      ? Array.from(new Set([p.image, ...p.images])).filter(Boolean)
      : [p.image].filter(Boolean);
  const allImages = rawImages.length > 0 ? rawImages : [""];

  const discountPercent =
    p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;

  const reviewCount = p.numReviews || p.reviews?.length || 0;
  const computedAvgRating =
    reviewCount > 0
      ? p.rating
        ? Number(p.rating).toFixed(1)
        : (
            p.reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
            p.reviews.length
          ).toFixed(1)
      : null;

  return (
    <div className="details-page-wrapper">
      <div className="details-page">
        {/* LEFT: GALLERY */}
        <div className="details-left">
          <div
            className="carousel-container"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={() => handleTouchEnd(allImages.length)}
          >
            {discountPercent > 0 && (
              <span className="discount-badge-overlay">{discountPercent}% OFF</span>
            )}

            {allImages.length > 1 && (
              <span className="image-counter-badge">
                {activeImgIndex + 1} / {allImages.length}
              </span>
            )}

            <img
              src={getSafeImageSrc(allImages[activeImgIndex])}
              alt={p.name}
              className="details-img"
              onError={handleImageFallback}
            />

            {allImages.length > 1 && (
              <div className="carousel-controls">
                <button
                  type="button"
                  className="carousel-btn prev"
                  onClick={() =>
                    setActiveImgIndex((prev) => (prev === 0 ? allImages.length - 1 : prev - 1))
                  }
                  aria-label="Previous image"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="carousel-btn next"
                  onClick={() =>
                    setActiveImgIndex((prev) => (prev === allImages.length - 1 ? 0 : prev + 1))
                  }
                  aria-label="Next image"
                >
                  ›
                </button>
              </div>
            )}

            {allImages.length > 1 && (
              <div className="carousel-dots">
                {allImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`View image ${idx + 1}`}
                    aria-pressed={idx === activeImgIndex}
                    className={`dot ${idx === activeImgIndex ? "active" : ""}`}
                    onClick={() => setActiveImgIndex(idx)}
                  />
                ))}
              </div>
            )}
          </div>

          {allImages.length > 1 && (
            <div className="thumbnail-strip">
              {allImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`thumbnail-btn ${idx === activeImgIndex ? "active" : ""}`}
                  aria-label={`Select thumbnail ${idx + 1}`}
                  onClick={() => setActiveImgIndex(idx)}
                >
                  <img
                    src={getSafeImageSrc(img)}
                    alt={`${p.name} view ${idx + 1}`}
                    className={`thumbnail ${idx === activeImgIndex ? "active" : ""}`}
                    loading="lazy"
                    onError={handleImageFallback}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: DETAILS */}
        <div className="details-right">
          <div className="category-breadcrumb">
            <Link to={`/products?category=${encodeURIComponent(p.category || "")}`} className="cat-chip">
              {formatCategoryLabel(p.category)}
            </Link>
            {p.subcategory && (
              <span className="sub-chip">› {formatCategoryLabel(p.subcategory)}</span>
            )}
          </div>

          <h1 className="product-title">{p.name}</h1>

          {/* Rating Summary — only show star average when actual reviews exist */}
          <div className="product-rating-summary">
            {computedAvgRating ? (
              <>
                <div className="rating-pill">
                  <span>{computedAvgRating}</span>
                  <StarIcon size={13} />
                </div>
                <span className="reviews-count">
                  ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
                </span>
              </>
            ) : (
              <span className="reviews-count">No customer reviews yet</span>
            )}
          </div>

          <div className="price-container">
            <span className="selling-price">₹{p.price}</span>
            {p.mrp && p.mrp > p.price && (
              <>
                <span className="mrp-price">₹{p.mrp}</span>
                <span className="discount-tag">{discountPercent}% OFF</span>
              </>
            )}
          </div>
          <span className="tax-inclusive-text">Inclusive of all taxes</span>

          {p.stock <= 0 ? (
            <div className="stock-status out-of-stock">
              <span className="red-badge">Out of Stock</span>
            </div>
          ) : (
            <div className="stock-status in-stock">
              <span className="green-badge">In Stock ({p.stock} available)</span>
            </div>
          )}

          {/* Shipping & Estimated Delivery Guidance */}
          <div className="purchase-shipping-delivery-card" aria-label="Shipping and estimated delivery">
            <p className="shipping-rule-note">
              <TruckIcon size={16} aria-hidden="true" />
              <span>
                ₹50 shipping charge applies to orders below ₹1,000. Free shipping on orders of ₹1,000 and above.
              </span>
            </p>
            <div className="estimated-delivery-info">
              <strong>Estimated Delivery (from Velankanni, PIN 611111)</strong>
              <ul className="delivery-zone-summary-list">
                {DELIVERY_ZONE_GUIDES.map((zone) => (
                  <li key={zone.zone}>
                    {zone.zoneName}: {zone.label}.
                  </li>
                ))}
              </ul>
              <form className="pincode-check-form" onSubmit={checkDeliveryByPincode}>
                <label htmlFor="product-delivery-pincode" className="sr-only">
                  Enter 6-digit delivery PIN code
                </label>
                <div className="pincode-input-wrap">
                  <MapPinIcon size={14} aria-hidden="true" />
                  <input
                    ref={pincodeInputRef}
                    id="product-delivery-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincodeInput}
                    onChange={handlePincodeInputChange}
                    placeholder="Enter 6-digit PIN (e.g. 600001)"
                  />
                  {pincodeInput && (
                    <button
                      type="button"
                      className="pincode-clear-btn"
                      onClick={handleClearPincode}
                      aria-label="Clear pincode"
                      title="Clear pincode"
                    >
                      ×
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="pincode-check-btn"
                  disabled={deliveryState.status === "loading"}
                >
                  {deliveryState.status === "loading" ? "Checking..." : "Check"}
                </button>
              </form>
              <button
                type="button"
                className="delivery-fallback-toggle-link"
                onClick={() => {
                  const next = !showLocationFallback;
                  setShowLocationFallback(next);
                  if (next) ensureZoneCatalog();
                }}
              >
                {showLocationFallback ? "Hide State / District selector" : "Unsure of PIN? Select State / District"}
              </button>
              {showLocationFallback && (
                <DeliveryLocationFallback
                  idPrefix="product-delivery-fallback"
                  states={zoneCatalog?.states}
                  districtsByState={zoneCatalog?.districtsByState}
                  selectedState={selectedState}
                  selectedDistrict={selectedDistrict}
                  onStateChange={handleFallbackStateChange}
                  onDistrictChange={handleFallbackDistrictChange}
                  onSubmit={checkDeliveryByLocation}
                  loading={deliveryState.status === "loading"}
                />
              )}
              {deliveryState.status === "invalid" && (
                <p className="pincode-result-msg error" role="alert">{deliveryState.error}</p>
              )}
              {deliveryState.status === "ready" && deliveryState.data && (() => {
                if (deliveryState.data.available) {
                  const summary = formatDeliveryEstimateSummary(deliveryState.data);
                  const targetLabel = deliveryState.data.pincode || summary.locationText || "your location";
                  return (
                    <p className="pincode-result-msg success">
                      Estimated delivery to <strong>{targetLabel}</strong>
                      {deliveryState.data.pincode && summary.locationText ? ` (${summary.locationText})` : ""}:{" "}
                      <strong>{summary.label}</strong>
                      {summary.zoneName ? ` · ${summary.zoneName}` : ""}
                    </p>
                  );
                }
                return (
                  <p className="pincode-result-msg unavailable">
                    {deliveryState.data.message ||
                      "Delivery estimate unavailable. You can still continue checkout without an estimate."}
                  </p>
                );
              })()}
              <p className="estimated-delivery-disclaimer">
                {ESTIMATED_DELIVERY_DISCLAIMER} Final estimate is confirmed at checkout.
              </p>
            </div>
          </div>

          {/* Trust Features */}
          <div className="trust-features-bar">
            <div className="trust-item">
              <span className="trust-icon" aria-hidden="true"><TruckIcon size={18} /></span>
              <span className="trust-label">Carefully Packed</span>
            </div>
            <div className="trust-item">
              <span className="trust-icon" aria-hidden="true"><ShieldCheckIcon size={18} /></span>
              <span className="trust-label">Authentic Store</span>
            </div>
            <div className="trust-item">
              <span className="trust-icon" aria-hidden="true"><LockIcon size={18} /></span>
              <span className="trust-label">Secure Checkout</span>
            </div>
            <div className="trust-item">
              <span className="trust-icon" aria-hidden="true"><PhoneIcon size={18} /></span>
              <span className="trust-label">Support Ready</span>
            </div>
          </div>

          {/* Description Box */}
          <div className="description-card">
            <h3>Product Overview & Specifications</h3>
            <p className="product-desc">{formatProductDescription(p.description)}</p>
          </div>

          {/* ADD TO CART */}
          {user?.isAdmin ? (
            <div className="admin-order-notice">
              Admin access — ordering is disabled.
            </div>
          ) : (
            <div className="cart-action-block">
              {p.stock > 0 && (
                <div className="qty-selector-container">
                  <span className="qty-label">Qty:</span>
                  <button
                    type="button"
                    className="qty-btn minus"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    disabled={qty <= 1}
                  >
                    -
                  </button>
                  <span className="qty-value">{qty}</span>
                  <button
                    type="button"
                    className="qty-btn plus"
                    aria-label="Increase quantity"
                    onClick={() => setQty((prev) => Math.min(p.stock, prev + 1))}
                    disabled={qty >= p.stock}
                  >
                    +
                  </button>
                </div>
              )}

              <button
                type="button"
                className="btn-cart"
                onClick={addToCart}
                disabled={p.stock <= 0}
              >
                {p.stock <= 0 ? "Out of Stock" : "Add to Cart"}
              </button>
            </div>
          )}

          {/* CONTACT & QUERY SECTION */}
          <div className="query-box">
            <p className="query-title">Have questions or want custom bulk orders?</p>
            <div className="contact-buttons">
              <a
                className="contact-btn wa"
                href={`https://wa.me/919842004217?text=${encodeURIComponent(
                  `Hi! I want to inquire about ${p.name}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>

              <a
                className="contact-btn insta"
                href="https://www.instagram.com/sri_gayathri_religious"
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram
              </a>

              <a className="contact-btn call" href="tel:+919597580853">
                Call Us
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* REVIEWS & RATINGS SECTION */}
      <div className="reviews-section">
        <h2>Customer Reviews & Ratings</h2>
        {p.reviews && p.reviews.length > 0 ? (
          <div className="reviews-list">
            {p.reviews.map((r) => (
              <div key={r._id} className="review-card">
                <div className="review-header">
                  <strong>{r.name}</strong>
                  <div className="review-stars-date">
                    <span className="review-stars" aria-label={`${r.rating} out of 5 stars`}>
                      {renderStars(r.rating)}
                    </span>
                    <span className="review-date">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <p className="review-comment">{r.comment}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="no-reviews">No customer reviews yet. Be the first to share feedback!</p>
        )}

        {/* SUBMIT REVIEW FORM */}
        {user && !user.isAdmin ? (
          <form onSubmit={handleReviewSubmit} className="review-form">
            <h3>Write a Review</h3>

            <div className="form-group">
              <label className="rating-label">Your Rating</label>
              <div className="interactive-stars-group" role="radiogroup" aria-label="Select rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={newRating === star}
                    aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                    className={`interactive-star ${star <= newRating ? "gold" : "gray"}`}
                    onClick={() => setNewRating(star)}
                  >
                    ★
                  </button>
                ))}
                <span className="rating-desc-label">
                  {newRating === 5 && "5/5 (Excellent)"}
                  {newRating === 4 && "4/5 (Very Good)"}
                  {newRating === 3 && "3/5 (Good)"}
                  {newRating === 2 && "2/5 (Fair)"}
                  {newRating === 1 && "1/5 (Poor)"}
                </span>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="review-comment-input">Your Feedback</label>
              <textarea
                id="review-comment-input"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Share your experience with this item..."
                required
              />
            </div>
            <button type="submit" className="submit-review-btn">
              Submit Review
            </button>
          </form>
        ) : user?.isAdmin ? (
          <p className="admin-review-block">Administrative accounts cannot write reviews.</p>
        ) : (
          <p className="login-review-prompt">
            Please <Link to="/login">log in</Link> to write a review.
          </p>
        )}
      </div>

      {/* SIMILAR PRODUCTS SECTION */}
      {similarProducts.length > 0 && (
        <div className="similar-products-section">
          <div className="similar-header">
            <h2 className="similar-title">Similar Products You May Like</h2>
            <span className="similar-subtitle">
              More items in {formatCategoryLabel(p.category)}
            </span>
          </div>

          <div className="similar-products-grid">
            {similarProducts.map((sim) => {
              const simDiscount =
                sim.mrp && sim.mrp > sim.price
                  ? Math.round(((sim.mrp - sim.price) / sim.mrp) * 100)
                  : 0;
              const simReviewCount = sim.numReviews || sim.reviews?.length || 0;
              const simRating =
                simReviewCount > 0 && sim.rating ? Number(sim.rating).toFixed(1) : null;

              return (
                <article className="similar-card" key={sim._id}>
                  <Link to={`/product/${sim._id}`} className="similar-card-link">
                    <div className="similar-img-wrapper">
                      {simDiscount > 0 && (
                        <span className="similar-discount-badge">{simDiscount}% OFF</span>
                      )}
                      <img
                        src={getSafeImageSrc(sim.image)}
                        alt={sim.name}
                        className="similar-img"
                        loading="lazy"
                        onError={handleImageFallback}
                      />
                    </div>
                    <h3 className="similar-card-name">{sim.name}</h3>
                  </Link>

                  <div className="similar-card-info">
                    {simRating && (
                      <div className="similar-card-rating">
                        <span className="similar-star-badge">
                          {simRating} ★
                        </span>
                      </div>
                    )}

                    <div className="similar-card-price-row">
                      <span className="similar-price">₹{sim.price}</span>
                      {sim.mrp && sim.mrp > sim.price && (
                        <span className="similar-mrp">₹{sim.mrp}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="similar-view-btn"
                      onClick={() => navigate(`/product/${sim._id}`)}
                    >
                      View Details
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* MOBILE STICKY BOTTOM BAR */}
      {!user?.isAdmin && p.stock > 0 && (
        <div className="mobile-sticky-cta">
          <div className="sticky-price-info">
            <span className="sticky-price">₹{p.price * qty}</span>
            <span className="sticky-qty-text">
              ({qty} item{qty > 1 ? "s" : ""})
            </span>
          </div>
          <button type="button" className="sticky-cart-btn" onClick={addToCart}>
            Add to Cart
          </button>
        </div>
      )}
    </div>
  );
};

export default ProductDetails;
