// src/pages/Cart.jsx
import React, { useEffect, useState, useContext, useRef } from "react";
import API from "../api";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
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
  const [total, setTotal] = useState(0);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const payLockRef = useRef(false);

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

        const totalAmount = items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );
        setTotal(totalAmount);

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

      setTotal(
        updatedItems.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        )
      );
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
          setTotal(updated.reduce((sum, item) => sum + item.price * item.quantity, 0));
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

    try {
      await API.put(
        "/users/update-profile",
        {
          username: cleanName,
          mobile: cleanMobile,
          address: cleanAddress,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setUser((prev) => ({
        ...prev,
        username: cleanName,
        mobile: cleanMobile,
        address: cleanAddress,
      }));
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

    showConfirm({
      title: "Confirm Order & Pay",
      message: `Are you sure you want to place this order and proceed to payment of ₹${total}?`,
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
            { deliveryInstructions },
            { headers: { Authorization: `Bearer ${token}` } }
          );

          const { orderId, amount } = res.data;

          const options = {
            key: razorpayKey,
            amount: amount * 100, // in paise
            currency: "INR",
            name: "Sri Gayathri Religious",
            description: "Checkout Payment",
            order_id: orderId,
            modal: {
              ondismiss: releasePayLock,
            },

            handler: async (response) => {
              try {
                await API.post(
                  "/orders/place",
                  {
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                    deliveryInstructions,
                  },
                  { headers: { Authorization: `Bearer ${token}` } }
                );

                setCart([]);
                setTotal(0);
                setCartCount(0); // clear cart count on successful placement
                setConfirmOpen(false);
                showAlert({
                  title: "Success",
                  message: "Order placed successfully!",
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
          <p><strong>Total:</strong> ₹{total}</p>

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
                    {deliveryInstructions && (
                      <p className="confirm-instr-note"><strong>Note:</strong> "{deliveryInstructions}"</p>
                    )}
                  </div>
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

                <h3 className="confirm-total">
                  Total Payable: <span>₹{total}</span>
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
