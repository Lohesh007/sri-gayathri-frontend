import React, { useEffect, useState, useContext } from "react";
import API from "../api";
import { Link, useNavigate } from "react-router-dom";
import { ModalContext } from "../context/ModalContext";
import { getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
import { BrandPageBadge } from "../components/BrandCrest";
import { formatDeliveryEstimateSummary } from "../utils/deliveryZones";
import {
  PackageIcon,
  TruckIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  WarningIcon,
  EditIcon,
  UserIcon,
  PhoneIcon,
  MapPinIcon,
} from "../components/Icons";
import "../styles/ecommerce.css";
import "../styles/orders.css";

const Orders = () => {
  const token = localStorage.getItem("token") || sessionStorage.getItem("token");
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showAlert, showConfirm } = useContext(ModalContext);

  // States for order shipping editing modal
  const [editingOrder, setEditingOrder] = useState(null);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editInstructions, setEditInstructions] = useState("");

  useEffect(() => {
    if (!token) return navigate("/login");

    const fetchOrders = async () => {
      try {
        setLoading(true);
        const res = await API.get("/orders");
        setOrders(res.data || []);
      } catch (err) {
        console.error("Failed to load orders list:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [token, navigate]);

  useEffect(() => {
    if (!editingOrder) return;
    const handleKey = (e) => {
      if (e.key === "Escape") setEditingOrder(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [editingOrder]);

  // Cancel Order Function
  const cancelOrder = async (id) => {
    showConfirm({
      title: "Cancel Order",
      message: "Are you sure you want to cancel this order?",
      type: "warning",
      confirmText: "Yes, Cancel Order",
      onConfirm: async () => {
        try {
          const res = await API.put(`/orders/cancel/${id}`);
          showAlert({
            title: "Success",
            message: "Order cancelled successfully!",
            type: "success"
          });
          setOrders(orders.map(o => o._id === id ? (res?.data?.order || { ...o, status: "Cancelled" }) : o));
        } catch (err) {
          console.error(err);
          showAlert({
            title: "Error",
            message: err.response?.data?.message || "Cannot cancel this order.",
            type: "error"
          });
        }
      }
    });
  };

  const openEditModal = (order) => {
    setEditingOrder(order);
    setEditName(order.customerName || "");
    setEditMobile(order.mobile || "");
    setEditAddress(order.address || "");
    setEditInstructions(order.deliveryInstructions || "");
  };

  const saveShippingDetails = async () => {
    if (!editAddress.trim()) {
      showAlert({ title: "Validation Error", message: "Delivery address cannot be empty", type: "error" });
      return;
    }
    if (!/^\d{10}$/.test(editMobile)) {
      showAlert({ title: "Validation Error", message: "Please enter a valid 10-digit mobile number", type: "error" });
      return;
    }
    if (!editName.trim()) {
      showAlert({ title: "Validation Error", message: "Name cannot be empty", type: "error" });
      return;
    }

    try {
      await API.put(`/orders/${editingOrder._id}/update-shipping`, {
        customerName: editName,
        mobile: editMobile,
        address: editAddress,
        deliveryInstructions: editInstructions,
      });

      showAlert({
        title: "Success",
        message: "Shipping details updated successfully!",
        type: "success"
      });

      setOrders(
        orders.map((o) =>
          o._id === editingOrder._id
            ? {
                ...o,
                customerName: editName,
                mobile: editMobile,
                address: editAddress,
                deliveryInstructions: editInstructions,
              }
            : o
        )
      );

      setEditingOrder(null);
    } catch (err) {
      console.error("Update shipping details error:", err);
      showAlert({
        title: "Error",
        message: err.response?.data?.message || "Failed to update shipping details",
        type: "error"
      });
    }
  };

  // Status Icons
  const statusIcon = (status) => {
    switch (status) {
      case "Delivered":
        return (
          <span className="status delivered">
            <CheckCircleIcon size={15} /> Delivered
          </span>
        );
      case "Shipped":
        return (
          <span className="status shipped">
            <TruckIcon size={15} /> Shipped
          </span>
        );
      case "Processing":
        return (
          <span className="status processing">
            <PackageIcon size={15} /> Processing
          </span>
        );
      case "Cancelled":
        return (
          <span className="status cancelled">
            <AlertCircleIcon size={15} /> Cancelled
          </span>
        );
      case "StockIssue":
      case "PaymentMismatch":
      case "ProcessingPayment":
        return <span className="status cancelled">Needs Support Review</span>;
      default:
        return (
          <span className="status placed">
            <CheckCircleIcon size={15} /> Order Placed
          </span>
        );
    }
  };

  // Status timeline rendering helper
  const renderTimeline = (status) => {
    if (status === "Cancelled") {
      return (
        <div className="order-timeline cancelled">
          <div className="timeline-step completed active cancelled">
            <div className="step-dot" />
            <span className="step-text">Order Cancelled</span>
          </div>
        </div>
      );
    }

    if (status === "StockIssue" || status === "PaymentMismatch" || status === "ProcessingPayment") {
      return (
        <div className="order-timeline cancelled">
          <div className="timeline-step completed active cancelled">
            <div className="step-dot" />
            <span className="step-text">Payment Received — Manual Support Review ({status})</span>
          </div>
        </div>
      );
    }

    const steps = ["Pending", "Processing", "Shipped", "Delivered"];
    const currentIndex = steps.indexOf(status);

    return (
      <div className="order-timeline">
        <div className="timeline-progress-bar">
          <div 
            className="timeline-progress-fill" 
            style={{ width: `${(currentIndex / (steps.length - 1)) * 100}%` }}
          />
        </div>
        <div className="timeline-steps">
          {steps.map((step, index) => {
            const isCompleted = index <= currentIndex;
            const isActive = index === currentIndex;
            return (
              <div 
                key={step} 
                className={`timeline-step ${isCompleted ? "completed" : ""} ${isActive ? "active" : ""}`}
              >
                <div className="step-dot" />
                <span className="step-text">{step}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const formatRefundDate = (dateValue) => {
    if (!dateValue) return null;
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const renderRefundSection = (order) => {
    const refundStatus = order.refundStatus;
    if (!refundStatus || refundStatus === "none") return null;

    const amount = Number(order.refundAmount || 0);
    const isPartial = amount > 0 && amount < Number(order.totalAmount || 0);
    const shortOrderId = String(order._id || "").slice(-6);

    const statusConfig = {
      pending: {
        badgeClass: "refund-pending",
        label: "Refund Initiated",
        description: `Your refund of ₹${amount}${isPartial ? ` (partial refund for ₹${order.totalAmount} order)` : ""} has been initiated with Razorpay. Typical bank processing takes 5–7 business days.`,
        dateLabel: "Initiated On",
        dateValue: formatRefundDate(order.refundInitiatedAt),
      },
      processing: {
        badgeClass: "refund-processing",
        label: "Refund Processing",
        description: `Your refund of ₹${amount}${isPartial ? ` (partial refund for ₹${order.totalAmount} order)` : ""} is currently processing with Razorpay. Expected timeline is 5–7 business days (bank processing times may vary).`,
        dateLabel: "Initiated On",
        dateValue: formatRefundDate(order.refundInitiatedAt),
      },
      processed: {
        badgeClass: "refund-processed",
        label: isPartial ? "Partial Refund Completed" : "Refund Completed",
        description: `Your refund of ₹${amount}${isPartial ? ` (partial refund for ₹${order.totalAmount} order)` : ""} has been processed by Razorpay. Your bank may take additional time to credit your original payment method.`,
        dateLabel: "Processed On",
        dateValue: formatRefundDate(order.refundProcessedAt || order.refundInitiatedAt),
      },
      failed: {
        badgeClass: "refund-failed",
        label: "Refund Failed",
        description: `We could not complete your refund automatically. Our team has been alerted for manual assistance—please contact support on WhatsApp (+91 98420 04217) or loheshwaran311@gmail.com with Order #${shortOrderId}.`,
        dateLabel: "Updated On",
        dateValue: formatRefundDate(order.refundFailedAt || order.refundInitiatedAt),
      },
    };

    const meta = statusConfig[refundStatus] || statusConfig.processing;
    const refundEntries = Array.isArray(order.refunds) ? order.refunds : [];

    return (
      <div className={`refund-status-box ${meta.badgeClass}`}>
        <div className="refund-status-header">
          <span className="refund-status-title">{meta.label}</span>
          {refundStatus !== "failed" && amount > 0 && (
            <span className="refund-amount-pill">₹{amount}</span>
          )}
        </div>
        <p className="refund-status-message">{meta.description}</p>
        <div className="refund-status-meta">
          {order.refundId && (
            <span><b>Refund ID:</b> {order.refundId}</span>
          )}
          {meta.dateValue && (
            <span><b>{meta.dateLabel}:</b> {meta.dateValue}</span>
          )}
        </div>
        {refundEntries.length > 1 && (
          <div className="refund-history-list">
            {refundEntries.map((entry) => (
              <div className="refund-history-item" key={entry.refundId}>
                <span>{entry.refundId}</span>
                <span>₹{entry.amount} — {entry.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="orders-container">
      <BrandPageBadge label="Customer Orders" />
      <h1 className="orders-title">
        <PackageIcon size={24} /> My Orders
      </h1>

      {loading ? (
        <div className="no-orders-box">
          <div className="auth-loader" style={{ margin: "0 auto 12px" }} />
          <p>Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="no-orders-box">
          <h2>You have not placed any orders yet.</h2>
          <p>Start exploring our devotional collection.</p>

          <button
            type="button"
            className="continue-shopping-btn"
            onClick={() => navigate("/products")}
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        orders.map((order) => (
          <div className="order-card" key={order._id}>
            <div className="order-header">
              <h2>Order #{order._id.slice(-6)}</h2>
              {statusIcon(order.status)}
            </div>

            {/* Visual Tracking Timeline */}
            {renderTimeline(order.status)}

            {/* Refund Lifecycle Details (kept distinct from cancellation status) */}
            {renderRefundSection(order)}

            <div className="order-pricing-summary">
              {typeof order.subtotal === "number" && (
                <>
                  <p><strong>Subtotal:</strong> ₹{order.subtotal}</p>
                  <p>
                    <strong>Shipping:</strong>{" "}
                    {Number(order.shippingCharge || 0) === 0 ? "Free (₹0)" : `₹${order.shippingCharge}`}
                  </p>
                </>
              )}
              <p><strong>Total Amount:</strong> ₹{order.totalAmount}</p>
            </div>
            <p>
              <strong>Ordered On:</strong>{" "}
              {new Date(order.createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>

            <h3>Delivery Details</h3>
            <div className="order-address">
              <p><strong>Name:</strong> {order.customerName}</p>
              <p><strong>Mobile:</strong> {order.mobile}</p>
              <p><strong>Address:</strong> {order.address}</p>
              {order.pincode && <p><strong>PIN Code:</strong> {order.pincode}</p>}
              {order.deliveryEstimate?.label ? (
                <p>
                  <strong>Estimated Delivery:</strong>{" "}
                  {formatDeliveryEstimateSummary(order.deliveryEstimate).detailText}{" "}
                  <span className="delivery-estimate-note">(Estimate only, not guaranteed)</span>
                </p>
              ) : order.deliveryEstimate?.status === "unavailable" ? (
                <p>
                  <strong>Estimated Delivery:</strong>{" "}
                  Unavailable at checkout — standard zone timeframes apply upon dispatch from Velankanni (estimate only, not guaranteed).
                </p>
              ) : null}
              {order.deliveryInstructions && (
                <p className="order-instr-display">
                  <strong>Delivery Instructions:</strong> "{order.deliveryInstructions}"
                </p>
              )}
            </div>

            <h3>Items (Select to view product)</h3>
            {order.items.map((item) => {
              const content = (
                <>
                  <img
                    src={getSafeImageSrc(item.image)}
                    alt={item.name}
                    className="order-img"
                    loading="lazy"
                    onError={handleImageFallback}
                  />
                  <div>
                    <p className="item-name">{item.name}</p>
                    <p>₹{item.price} × {item.quantity}</p>
                  </div>
                </>
              );

              return item.productId ? (
                <Link
                  to={`/product/${item.productId}`}
                  className="order-item clickable-item"
                  key={item._id}
                >
                  {content}
                </Link>
              ) : (
                <div className="order-item" key={item._id}>
                  {content}
                </div>
              );
            })}

            {/* Actions Row */}
            {order.status !== "Cancelled" && order.status !== "Shipped" && order.status !== "Delivered" && (
              <div className="order-actions-row">
                <button
                  type="button"
                  className="edit-shipping-btn"
                  onClick={() => openEditModal(order)}
                >
                  <EditIcon size={15} /> Edit Shipping
                </button>
                <button
                  type="button"
                  className="cancel-order-btn"
                  onClick={() => cancelOrder(order._id)}
                >
                  <AlertCircleIcon size={15} /> Cancel Order
                </button>
              </div>
            )}
          </div>
        ))
      )}

      {/* EDIT SHIPPING DETAILS MODAL POPUP */}
      {editingOrder && (
        <div
          className="confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-shipping-title"
        >
          <div className="confirm-box">
            <h2 id="edit-shipping-title" className="confirm-title">
              <EditIcon size={18} /> Edit Shipping Address
            </h2>
            <p className="edit-modal-subtitle">Update delivery information for Order #{editingOrder._id.slice(-6)}</p>

            <div className="checkout-edit-field">
              <label htmlFor="order-edit-name" className="checkout-edit-label">
                <UserIcon size={15} /> Recipient Name
              </label>
              <input
                id="order-edit-name"
                className="edit-input"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Recipient name"
              />
            </div>

            <div className="checkout-edit-field">
              <label htmlFor="order-edit-mobile" className="checkout-edit-label">
                <PhoneIcon size={15} /> Contact Mobile Number
              </label>
              <input
                id="order-edit-mobile"
                className="edit-input"
                type="text"
                value={editMobile}
                onChange={(e) => setEditMobile(e.target.value)}
                placeholder="10-digit phone number"
              />
            </div>

            <div className="checkout-edit-field address-field">
              <label htmlFor="order-edit-address" className="checkout-edit-label delivery-address-header">
                <MapPinIcon size={15} /> Complete Delivery Address (Required)
              </label>
              <textarea
                id="order-edit-address"
                className="edit-textarea"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="Complete street, landmarks, city, pincode..."
              />
              <span className="address-warning-note">
                <WarningIcon size={14} /> Make sure address details are correct. Shipping labels cannot be changed once dispatch begins.
              </span>
            </div>

            <div className="checkout-edit-field">
              <label htmlFor="order-edit-notes" className="checkout-edit-label">
                <EditIcon size={15} /> Delivery Instructions (Optional)
              </label>
              <input
                id="order-edit-notes"
                className="edit-input"
                type="text"
                value={editInstructions}
                onChange={(e) => setEditInstructions(e.target.value)}
                placeholder="e.g. Leave with security, Ring bell..."
              />
            </div>

            <div className="confirm-actions">
              <button type="button" className="checkout-modal-btn gold" onClick={saveShippingDetails}>
                Save Details
              </button>

              <button type="button" className="checkout-modal-btn cancel" onClick={() => setEditingOrder(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Orders;
