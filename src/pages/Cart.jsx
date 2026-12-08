// src/pages/Cart.jsx
import React, { useEffect, useState, useContext, useMemo, useRef } from "react";
import API from "../api";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import {
  FREE_SHIPPING_THRESHOLD,
  calculateCartTotals,
  extractIndianPincode,
  getSafeImageSrc,
  handleImageFallback,
  isValidIndianPincode,
} from "../utils/productHelpers";
import {
  ESTIMATED_DELIVERY_DISCLAIMER,
  formatDeliveryEstimateSummary,
  validateFallbackLocation,
} from "../utils/deliveryZones";
import DeliveryLocationFallback from "../components/DeliveryLocationFallback";
import {
  MapPinIcon,
  CartIcon,
  EditIcon,
  WarningIcon,
  UserIcon,
  PhoneIcon,
  CheckCircleIcon,
} from "../components/Icons";
import "../styles/cart.css";

export const isPreviewHostname = (
  hostname = typeof window !== "undefined" ? window.location.hostname : ""
) => {
  const host = String(hostname || "").trim().toLowerCase();
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1") {
    return true;
  }
  if (host.endsWith(".netlify.live")) {
    return true;
  }
  // Netlify deploy previews, branch deploys, and permalinks use "<context>--<site>.netlify.app",
  // while the primary Netlify production domain "<site>.netlify.app" has no "--".
  if (host.endsWith(".netlify.app") && host.includes("--")) {
    return true;
  }
  return host.startsWith("deploy-preview-") || host.startsWith("preview.") || host.startsWith("staging.");
};

const Cart = () => {
  const [cart, setCart] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pincodeInput, setPincodeInput] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [showLocationFallback, setShowLocationFallback] = useState(false);
  const [zoneCatalog, setZoneCatalog] = useState(null);
  const [deliveryEstimate, setDeliveryEstimate] = useState({ status: "idle", data: null });
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const payLockRef = useRef(false);
  const estimateCacheRef = useRef(new Map());

  const { subtotal, shippingCharge, totalAmount } = useMemo(
    () => calculateCartTotals(cart),
    [cart]
  );

  const resolvedPincode = useMemo(() => {
    const typed = String(pincodeInput || "").trim();
    if (typed) return typed;
    return extractIndianPincode(user?.address || "");
  }, [pincodeInput, user]);

  const releasePayLock = () => {
    payLockRef.current = false;
    setIsPaying(false);
  };

  const navigate = useNavigate();
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
  const { setCartCount } = useContext(AuthContext);
  const { showAlert, showConfirm } = useContext(ModalContext);

  // Load Cart + User Profile
  useEffect(() => {
    if (!token) return navigate("/login");

    const fetchData = async () => {
      try {
        setLoading(true);
        const cartRes = await API.get("/cart", {
          headers: { Authorization: `Bearer ${token}` },
        });

        const userRes = await API.get("/users/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });

        const items = cartRes.data?.items || [];
        setCart(items);
        setUser(userRes.data);
        setPincodeInput(
          userRes.data?.pincode || extractIndianPincode(userRes.data?.address || "")
        );

        const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
        setCartCount(totalQty);
      } catch (err) {
        console.error("Failed to load cart details:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token, navigate, setCartCount]);

  useEffect(() => {
    if (!confirmOpen) return;
    const handleKey = (e) => {
      if (e.key === "Escape" && !isPaying) {
        setConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [confirmOpen, isPaying]);

  const userAddressText = user?.address || "";

  useEffect(() => {
    if ((!showLocationFallback && deliveryEstimate.status !== "missing_pincode") || zoneCatalog) {
      return;
    }
    let cancelled = false;
    API.get("/orders/delivery-zones")
      .then((res) => {
        if (!cancelled && res?.data?.districtsByState) {
          setZoneCatalog(res.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showLocationFallback, deliveryEstimate.status, zoneCatalog]);

  useEffect(() => {
    if (editing || !user || cart.length === 0) return;
    const validPin = isValidIndianPincode(resolvedPincode) ? resolvedPincode : "";
    if (!validPin && !selectedState) {
      setDeliveryEstimate({ status: "missing_pincode", data: null });
      return;
    }

    if (selectedState) {
      const locationValidation = validateFallbackLocation({
        state: selectedState,
        district: selectedDistrict,
        districtsByState: zoneCatalog?.districtsByState,
      });
      if (!locationValidation.valid) {
        setSelectedDistrict("");
        setDeliveryEstimate({
          status: "ready",
          data: {
            available: false,
            isValidationError: true,
            canSelectLocationFallback: true,
            message: locationValidation.error,
          },
        });
        return;
      }
    }

    const cacheKey = `${validPin}|${selectedState}|${selectedDistrict}|${userAddressText.trim()}`;
    const cached = estimateCacheRef.current.get(cacheKey);
    if (cached) {
      setDeliveryEstimate({ status: "ready", data: cached });
      return;
    }

    let cancelled = false;
    const fetchEstimate = async () => {
      setDeliveryEstimate({ status: "loading", data: null });
      try {
        const payload = { address: userAddressText };
        if (validPin) payload.pincode = validPin;
        if (selectedState) payload.state = selectedState;
        if (selectedDistrict) payload.district = selectedDistrict;

        const res = await API.post(
          "/orders/delivery-estimate",
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!cancelled) {
          const estimateData = res?.data || null;
          if (estimateData?.available) {
            estimateCacheRef.current.set(cacheKey, estimateData);
          } else if (estimateData?.canSelectLocationFallback) {
            setShowLocationFallback(true);
          }
          setDeliveryEstimate({ status: "ready", data: estimateData });
        }
      } catch (err) {
        if (!cancelled) {
          setShowLocationFallback(true);
          const errData = err?.response?.data;
          const isValidationError =
            err?.response?.status === 400 ||
            errData?.reason === "INVALID_DISTRICT" ||
            errData?.reason === "INVALID_STATE" ||
            errData?.reason === "INVALID_PINCODE";
          setDeliveryEstimate({
            status: "ready",
            data: errData
              ? { ...errData, available: false, isValidationError, canSelectLocationFallback: true }
              : {
                  available: false,
                  isValidationError,
                  canSelectLocationFallback: true,
                  message:
                    "Delivery timeframe is unavailable for this location. You may still continue checkout and place your order.",
                },
          });
        }
      }
    };

    fetchEstimate();
    return () => {
      cancelled = true;
    };
  }, [confirmOpen, editing, resolvedPincode, selectedState, selectedDistrict, zoneCatalog, userAddressText, user, cart.length, token]);

  // Quantity update
  const updateQty = async (id, qty) => {
    if (qty < 1) return;

    // Find the item in state to check stock levels
    const item = cart.find((i) => i._id === id);
    const stock = item?.productId?.stock ?? 999;

    if (qty > stock) {
      showAlert({
        title: "Insufficient Stock",
        message: `Sorry, only ${stock} items are available in stock.`,
        type: "warning"
      });
      return;
    }

    try {
      await API.put(
        `/cart/update/${id}`,
        { quantity: qty },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const updatedItems = cart.map((item) =>
        item._id === id ? { ...item, quantity: qty } : item
      );
      setCart(updatedItems);
      setCartCount(updatedItems.reduce((sum, item) => sum + item.quantity, 0));
    } catch (err) {
      console.error("Failed to update cart quantity:", err);
      showAlert({
        title: "Error",
        message: "Failed to update quantity.",
        type: "error"
      });
    }
  };

  // Remove item
  const removeItem = async (id) => {
    showConfirm({
      title: "Remove Item",
      message: "Are you sure you want to remove this item from your cart?",
      type: "warning",
      confirmText: "Yes, Remove",
      onConfirm: async () => {
        try {
          await API.delete(`/cart/remove/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });

          const updated = cart.filter((i) => i._id !== id);
          setCart(updated);
          setCartCount(updated.reduce((sum, item) => sum + item.quantity, 0));
        } catch (err) {
          console.error("Remove item error:", err);
          showAlert({
            title: "Error",
            message: "Failed to remove item from cart",
            type: "error"
          });
        }
      }
    });
  };

  // Save edited user details
  const saveDetails = async () => {
    const cleanName = (user?.username || "").trim();
    const cleanMobile = String(user?.mobile || "").trim();
    const cleanAddress = (user?.address || "").trim();
    const cleanPincode = String(pincodeInput || "").trim();

    if (!cleanName) {
      showAlert({ title: "Validation Error", message: "Name cannot be empty", type: "error" });
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      showAlert({ title: "Validation Error", message: "Please enter a valid 10-digit mobile number", type: "error" });
      return;
    }
    if (!cleanAddress) {
      showAlert({ title: "Validation Error", message: "Delivery address cannot be empty", type: "error" });
      return;
    }
    if (cleanPincode && !isValidIndianPincode(cleanPincode)) {
      showAlert({ title: "Validation Error", message: "Please enter a valid 6-digit Indian PIN code", type: "error" });
      return;
    }

    const addressWithPin =
      cleanPincode && !extractIndianPincode(cleanAddress)
        ? `${cleanAddress}, PIN: ${cleanPincode}`
        : cleanAddress;

    try {
      await API.put(
        "/users/update-profile",
        {
          username: cleanName,
          mobile: cleanMobile,
          address: addressWithPin,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setUser((prev) => ({
        ...prev,
        username: cleanName,
        mobile: cleanMobile,
        address: addressWithPin,
      }));
      if (cleanPincode) {
        setPincodeInput(cleanPincode);
        setSelectedState("");
        setSelectedDistrict("");
        setShowLocationFallback(false);
      }
      setEditing(false);
      showAlert({
        title: "Success",
        message: "Shipping details updated successfully!",
        type: "success"
      });
    } catch (err) {
      console.error("Save profile details error:", err);
      showAlert({
        title: "Error",
        message: err.response?.data?.message || "Failed to update details",
        type: "error"
      });
    }
  };

  // Pay Now
  const payNow = async () => {
    if (payLockRef.current || isPaying) return;

    if (pincodeInput.trim() && !isValidIndianPincode(pincodeInput.trim())) {
      showAlert({
        title: "Validation Error",
        message: "Please enter a valid 6-digit Indian PIN code in Edit Details before paying.",
        type: "error",
      });
      return;
    }

    if (selectedState) {
      const locationValidation = validateFallbackLocation({
        state: selectedState,
        district: selectedDistrict,
        districtsByState: zoneCatalog?.districtsByState,
      });
      if (!locationValidation.valid) {
        showAlert({
          title: "Validation Error",
          message: locationValidation.error,
          type: "error",
        });
        return;
      }
    }

    showConfirm({
      title: "Confirm Order & Pay",
      message: `Are you sure you want to place this order and proceed to payment of ₹${totalAmount}?`,
      type: "info",
      confirmText: "Yes, Pay Now",
      onConfirm: async () => {
        if (payLockRef.current) return;
        try {
          const razorpayKey = process.env.REACT_APP_RAZORPAY_KEY_ID?.trim();
          if (!razorpayKey) {
            showAlert({
              title: "Configuration Error",
              message: "Payment gateway key is not configured.",
              type: "error"
            });
            return;
          }

          if (
            isPreviewHostname(window.location.hostname) &&
            razorpayKey.toLowerCase().startsWith("rzp_live_")
          ) {
            showAlert({
              title: "Live Payment Blocked",
              message: "Live Razorpay payments are disabled on preview environments. Please use a Razorpay test key (rzp_test_*) with a staging backend.",
              type: "error"
            });
            return;
          }

          if (!window.Razorpay) {
            showAlert({
              title: "Payment Unavailable",
              message: "Payment checkout script failed to load. Please refresh and try again.",
              type: "error"
            });
            return;
          }

          payLockRef.current = true;
          setIsPaying(true);

          const res = await API.post(
            "/payment/create-order",
            {
              deliveryInstructions,
              pincode: isValidIndianPincode(resolvedPincode) ? resolvedPincode : undefined,
              state: selectedState || undefined,
              district: selectedDistrict || undefined,
              expectedSubtotal: subtotal,
              expectedShippingCharge: shippingCharge,
              expectedTotalAmount: totalAmount,
            },
            { headers: { Authorization: `Bearer ${token}` } }
          );

          const { orderId, amount } = res.data;

          const options = {
            key: razorpayKey,
            amount: Math.round(Number(amount) * 100), // backend-verified subtotal + shipping in paise
            currency: "INR",
            name: "Sri Gayathri Religious",
            description: "Checkout Payment",
            order_id: orderId,
            modal: {
              ondismiss: releasePayLock,
            },

            handler: async (response) => {
              try {
                const placeRes = await API.post(
                  "/orders/place",
                  {
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                    deliveryInstructions,
                  },
                  { headers: { Authorization: `Bearer ${token}` } }
                );

                const placedOrder = placeRes?.data?.order;
                const shippingText =
                  Number(placedOrder?.shippingCharge ?? shippingCharge) === 0
                    ? "Free (₹0)"
                    : `₹${placedOrder?.shippingCharge ?? shippingCharge}`;
                const estimateSummary = formatDeliveryEstimateSummary(
                  placedOrder?.deliveryEstimate?.label
                    ? placedOrder.deliveryEstimate
                    : deliveryEstimate.data?.available
                      ? deliveryEstimate.data
                      : null
                );
                const estLabel = estimateSummary.detailText || estimateSummary.label;
                const confirmationMessage = placedOrder?._id
                  ? `Order #${String(placedOrder._id).slice(-6)} placed successfully! Subtotal: ₹${placedOrder.subtotal ?? subtotal}, Shipping: ${shippingText}, Total Paid: ₹${placedOrder.totalAmount ?? totalAmount}${estLabel ? `. Estimated Delivery: ${estLabel}` : ""}.`
                  : "Order placed successfully!";

                setCart([]);
                setCartCount(0); // clear cart count on successful placement
                setConfirmOpen(false);
                showAlert({
                  title: "Success",
                  message: confirmationMessage,
                  type: "success",
                  onConfirm: () => navigate("/orders")
                });
              } catch (verifyErr) {
                console.error("Order placement/verification error:", verifyErr);
                showAlert({
                  title: "Order Processing Issue",
                  message: verifyErr.response?.data?.message || "Payment verification failed! Please contact support.",
                  type: "error"
                });
              } finally {
                releasePayLock();
              }
            },

            theme: { color: "#5e0099" },
          };

          new window.Razorpay(options).open();
        } catch (err) {
          releasePayLock();
          console.error("Razorpay order creation failed:", err);
          showAlert({
            title: "Payment Error",
            message: err.response?.data?.message || "Payment Failed",
            type: "error"
          });
        }
      }
    });
  };

  const totalItemsQty = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="cart-container">
      <h1 className="cart-title">Your Cart</h1>

      {/* Loading State */}
      {loading && (
        <div className="empty-cart">
          <div className="auth-loader" style={{ margin: "0 auto 12px" }} />
          <p>Loading your cart...</p>
        </div>
      )}

      {/* Empty Cart */}
      {!loading && cart.length === 0 && (
        <div className="empty-cart">
          <p>Your cart is empty.</p>
          <button type="button" className="gold-btn" onClick={() => navigate("/products")}>
            Continue Shopping
          </button>
        </div>
      )}

      {/* Cart Items */}
      {!loading && cart.map((item) => {
        const stock = item.productId?.stock ?? 999;
        return (
          <div className="cart-item" key={item._id}>
            <img
              src={getSafeImageSrc(item.image)}
              alt={item.name}
              onError={handleImageFallback}
            />

            <div className="cart-details">
              <h3>{item.name}</h3>
              <p className="item-price">₹{item.price}</p>

              {/* Quantity Controls */}
              <div className="qty-box">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${item.name}`}
                  onClick={() => updateQty(item._id, item.quantity - 1)}
                  disabled={item.quantity <= 1}
                >
                  –
                </button>

                <span>{item.quantity}</span>

                <button
                  type="button"
                  aria-label={`Increase quantity of ${item.name}`}
                  onClick={() => updateQty(item._id, item.quantity + 1)}
                  disabled={item.quantity >= stock}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="remove-btn"
                onClick={() => removeItem(item._id)}
              >
                Remove
              </button>
            </div>
          </div>
        );
      })}

      {/* Summary */}
      {!loading && cart.length > 0 && (
        <div className="summary-box">
          <h2>Order Summary</h2>
          <p><strong>Items:</strong> {totalItemsQty}</p>
          <p><strong>Subtotal:</strong> ₹{subtotal}</p>
          <p>
            <strong>Shipping:</strong>{" "}
            {shippingCharge === 0 ? "Free (₹0)" : `₹${shippingCharge}`}
          </p>
          {shippingCharge > 0 && (
            <p className="cart-shipping-hint">
              Add ₹{FREE_SHIPPING_THRESHOLD - subtotal} more for free shipping on orders ₹1,000 and above.
            </p>
          )}
          {deliveryEstimate.data?.available && (() => {
            const summary = formatDeliveryEstimateSummary(deliveryEstimate.data);
            return (
              <p className="cart-shipping-hint">
                <strong>
                  Estimated Delivery ({deliveryEstimate.data.pincode || summary.locationText || resolvedPincode}):
                </strong>{" "}
                {summary.detailText} · Estimates only, not guaranteed.
              </p>
            );
          })()}
          <p><strong>Total:</strong> ₹{totalAmount}</p>

          <button type="button" className="gold-btn" onClick={() => setConfirmOpen(true)}>
            Proceed to Checkout
          </button>
        </div>
      )}

      {/* Confirmation Popup */}
      {confirmOpen && user && (
        <div
          className="confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-confirm-title"
        >
          <div className="confirm-box">
            <h2 id="checkout-confirm-title" className="confirm-title">
              Checkout Confirmation
            </h2>

            {/* NOT EDITING VIEW */}
            {!editing ? (
              <>
                <div className="checkout-summary-section">
                  <h4 className="section-subtitle">
                    <MapPinIcon size={16} /> Shipping Details
                  </h4>
                  <div className="confirm-info">
                    <p><strong>Name:</strong> {user.username || "—"}</p>
                    <p><strong>Mobile:</strong> {user.mobile || "Not set"}</p>
                    <p><strong>Address:</strong> {user.address || "Not set"}</p>
                    <p><strong>PIN Code:</strong> {isValidIndianPincode(resolvedPincode) ? resolvedPincode : "Not set"}</p>
                    {deliveryInstructions && (
                      <p className="confirm-instr-note"><strong>Note:</strong> "{deliveryInstructions}"</p>
                    )}
                  </div>
                </div>

                <div className="checkout-estimate-box" aria-label="Estimated delivery timeframe">
                  {deliveryEstimate.status === "loading" ? (
                    <p style={{ margin: 0 }}>
                      <strong>Estimated Delivery:</strong> Checking zone from Velankanni...
                    </p>
                  ) : deliveryEstimate.data?.available ? (() => {
                    const summary = formatDeliveryEstimateSummary(deliveryEstimate.data);
                    return (
                      <div>
                        <p style={{ margin: 0 }}>
                          <strong>Estimated Delivery:</strong> {summary.detailText}
                        </p>
                        <p className="checkout-estimate-disclaimer">
                          {ESTIMATED_DELIVERY_DISCLAIMER}
                        </p>
                      </div>
                    );
                  })() : deliveryEstimate.status === "missing_pincode" ? (
                    <div>
                      <p style={{ margin: 0 }}>
                        <strong>Estimated Delivery:</strong> Unavailable without a 6-digit PIN code or State selection. You may continue checkout, or select your State &amp; District below.
                      </p>
                      <DeliveryLocationFallback
                        idPrefix="checkout-delivery-fallback"
                        states={zoneCatalog?.states}
                        districtsByState={zoneCatalog?.districtsByState}
                        selectedState={selectedState}
                        selectedDistrict={selectedDistrict}
                        onStateChange={(nextState) => {
                          setSelectedState(nextState);
                          setSelectedDistrict("");
                        }}
                        onDistrictChange={setSelectedDistrict}
                      />
                    </div>
                  ) : (
                    <div>
                      <p
                        style={{ margin: 0 }}
                        className={deliveryEstimate.data?.isValidationError ? "pincode-result-msg error" : undefined}
                        role={deliveryEstimate.data?.isValidationError ? "alert" : undefined}
                      >
                        <strong>Estimated Delivery:</strong>{" "}
                        {deliveryEstimate.data?.message ||
                          "Delivery timeframe is unavailable for this location. You may still continue checkout and place your order."}
                      </p>
                      {(showLocationFallback || deliveryEstimate.data?.canSelectLocationFallback) && (
                        <DeliveryLocationFallback
                          idPrefix="checkout-delivery-fallback"
                          states={zoneCatalog?.states}
                          districtsByState={zoneCatalog?.districtsByState}
                          selectedState={selectedState}
                          selectedDistrict={selectedDistrict}
                          onStateChange={(nextState) => {
                            setSelectedState(nextState);
                            setSelectedDistrict("");
                          }}
                          onDistrictChange={setSelectedDistrict}
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="checkout-summary-section">
                  <h4 className="section-subtitle">
                    <CartIcon size={16} /> Items Review ({totalItemsQty})
                  </h4>
                  <div className="checkout-items-list">
                    {cart.map((item) => (
                      <div className="checkout-item-row" key={item._id}>
                        <img
                          src={getSafeImageSrc(item.image)}
                          alt={item.name}
                          className="checkout-item-thumb"
                          onError={handleImageFallback}
                        />
                        <div className="checkout-item-info">
                          <span className="checkout-item-name">{item.name}</span>
                          <span className="checkout-item-qty-price">
                            {item.quantity} x ₹{item.price} = <strong>₹{item.price * item.quantity}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="checkout-price-breakdown">
                  <div className="checkout-breakdown-row">
                    <span>Subtotal</span>
                    <strong>₹{subtotal}</strong>
                  </div>
                  <div className="checkout-breakdown-row">
                    <span>Shipping</span>
                    <strong>{shippingCharge === 0 ? "Free (₹0)" : `₹${shippingCharge}`}</strong>
                  </div>
                </div>

                <h3 className="confirm-total">
                  Total Payable: <span>₹{totalAmount}</span>
                </h3>

                <div className="confirm-actions">
                  <button
                    type="button"
                    className="checkout-modal-btn gold"
                    onClick={payNow}
                    disabled={isPaying}
                  >
                    {isPaying ? (
                      "Processing..."
                    ) : (
                      <>
                        <CheckCircleIcon size={16} /> Confirm & Pay
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="checkout-modal-btn purple"
                    onClick={() => setEditing(true)}
                  >
                    <EditIcon size={15} /> Edit Details
                  </button>

                  <button
                    type="button"
                    className="checkout-modal-btn cancel"
                    onClick={() => setConfirmOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* EDIT MODE */}
                <h3 className="edit-title">
                  <EditIcon size={17} /> Edit Delivery Details
                </h3>

                <div className="checkout-edit-field">
                  <label htmlFor="cart-edit-name" className="checkout-edit-label">
                    <UserIcon size={15} /> Recipient Name
                  </label>
                  <input
                    id="cart-edit-name"
                    className="edit-input"
                    type="text"
                    value={user.username || ""}
                    onChange={(e) => setUser({ ...user, username: e.target.value })}
                    placeholder="Enter recipient's full name"
                  />
                </div>

                <div className="checkout-edit-field">
                  <label htmlFor="cart-edit-mobile" className="checkout-edit-label">
                    <PhoneIcon size={15} /> Contact Mobile Number
                  </label>
                  <input
                    id="cart-edit-mobile"
                    className="edit-input"
                    type="text"
                    value={user.mobile || ""}
                    onChange={(e) => setUser({ ...user, mobile: e.target.value })}
                    placeholder="10-digit mobile number"
                  />
                </div>

                <div className="checkout-edit-field address-field">
                  <label htmlFor="cart-edit-address" className="checkout-edit-label delivery-address-header">
                    <MapPinIcon size={15} /> Complete Delivery Address (Required)
                  </label>
                  <textarea
                    id="cart-edit-address"
                    className="edit-textarea"
                    value={user.address || ""}
                    onChange={(e) => setUser({ ...user, address: e.target.value })}
                    placeholder="Enter your complete house number, street details, landmark, city, state, and pincode..."
                  />
                  <span className="address-warning-note">
                    <WarningIcon size={14} /> Please double-check your pincode and street address to help ensure accurate delivery.
                  </span>
                </div>

                <div className="checkout-edit-field">
                  <label htmlFor="cart-edit-pincode" className="checkout-edit-label">
                    <MapPinIcon size={15} /> Delivery PIN Code
                  </label>
                  <input
                    id="cart-edit-pincode"
                    className="edit-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincodeInput}
                    onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit Indian PIN code (e.g. 600001)"
                  />
                </div>

                <div className="checkout-edit-field">
                  <label htmlFor="cart-edit-notes" className="checkout-edit-label">
                    <EditIcon size={15} /> Special Delivery Instructions (Optional)
                  </label>
                  <input
                    id="cart-edit-notes"
                    className="edit-input"
                    type="text"
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="e.g. Leave with neighbor, Ring bell, Call before arrival..."
                  />
                </div>

                <div className="confirm-actions">
                  <button
                    type="button"
                    className="checkout-modal-btn gold"
                    onClick={saveDetails}
                  >
                    Save Details
                  </button>

                  <button
                    type="button"
                    className="checkout-modal-btn cancel"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;
