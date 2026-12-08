import React, { useEffect, useState, useContext, useCallback, useRef } from "react";
import API from "../api";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { useNavigate } from "react-router-dom";
import { getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
import { BrandPageBadge } from "../components/BrandCrest";
import { formatDeliveryEstimateSummary } from "../utils/deliveryZones";
import "../styles/admin-orders.css";

export default function AdminOrders() {
  const { user, authLoaded } = useContext(AuthContext);
  const { showAlert, showConfirm } = useContext(ModalContext);
  const navigate = useNavigate();
  const showAlertRef = useRef(showAlert);
  showAlertRef.current = showAlert;

  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("All");
  const [refundFilter, setRefundFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmountInput, setRefundAmountInput] = useState("");
  const [refundReasonInput, setRefundReasonInput] = useState("");
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [reconcilingId, setReconcilingId] = useState(null);
  const [retryingNotifId, setRetryingNotifId] = useState(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get("/orders/all");
      setOrders(res.data || []);
    } catch (err) {
      showAlertRef.current({
        title: "Load Error",
        message: "Failed to load orders.",
        type: "error"
      });
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Redirect if NOT admin
  useEffect(() => {
    if (!authLoaded) return;
    if (!user) return navigate("/login");
    if (!user.isAdmin) {
      showAlertRef.current({
        title: "Access Denied",
        message: "Access Denied — Admin Only",
        type: "error",
        onConfirm: () => navigate("/")
      });
      return;
    }
    fetchOrders();
  }, [authLoaded, user, navigate, fetchOrders]);

  const updateStatus = async (orderId, status) => {
    try {
      setSavingId(orderId);
      await API.put(`/orders/status/${orderId}`, { status });
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status } : o))
      );
      showAlert({
        title: "Success",
        message: "Order status updated successfully!",
        type: "success"
      });
    } catch (err) {
      showAlert({
        title: "Update Error",
        message: err.response?.data?.message || "Failed to update order status.",
        type: "error"
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleStatusChange = (orderId, newStatus, currentStatus) => {
    showConfirm({
      title: "Update Status",
      message: `Are you sure you want to change this order status from "${currentStatus}" to "${newStatus}"?`,
      type: "warning",
      confirmText: "Yes, Update",
      onConfirm: () => {
        updateStatus(orderId, newStatus);
      }
    });
  };

  const getRemainingRefundable = (order) => {
    const entries = Array.isArray(order?.refunds) ? order.refunds : [];
    const committed = entries
      .filter((r) => ["pending", "processing", "processed"].includes(r.status))
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const maxRefundable =
      Number.isFinite(Number(order?.capturedAmountPaise)) && Number(order.capturedAmountPaise) > 0
        ? Number((Number(order.capturedAmountPaise) / 100).toFixed(2))
        : Number(order?.totalAmount || 0);
    return Math.max(0, Number((maxRefundable - committed).toFixed(2)));
  };

  const openRefundModal = (order) => {
    const remaining = getRemainingRefundable(order);
    setRefundTarget(order);
    setRefundAmountInput(String(remaining));
    setRefundReasonInput(order.status === "Cancelled" ? "Customer cancelled order" : "");
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget || refundSubmitting) return;

    const remaining = getRemainingRefundable(refundTarget);
    const parsedAmount = Number(refundAmountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > remaining) {
      showAlert({
        title: "Invalid Refund Amount",
        message: `Enter a refund amount between ₹1 and ₹${remaining}.`,
        type: "error",
      });
      return;
    }

    try {
      setRefundSubmitting(true);
      const res = await API.post(`/payment/refund/${refundTarget._id}`, {
        amount: Number(parsedAmount.toFixed(2)),
        reason: refundReasonInput.trim(),
      });

      const updatedOrder = res.data?.order;
      if (updatedOrder) {
        setOrders((prev) => prev.map((o) => (o._id === refundTarget._id ? updatedOrder : o)));
      } else {
        await fetchOrders();
      }
      setRefundTarget(null);
      showAlert({
        title: "Refund Initiated",
        message: res.data?.message || "Refund initiated successfully via Razorpay.",
        type: "success",
      });
    } catch (err) {
      const updatedOrder = err.response?.data?.order;
      if (updatedOrder) {
        setOrders((prev) => prev.map((o) => (o._id === refundTarget._id ? updatedOrder : o)));
        setRefundTarget(null);
      }
      showAlert({
        title: "Refund Error",
        message: err.response?.data?.message || "Failed to initiate Razorpay refund.",
        type: "error",
      });
    } finally {
      setRefundSubmitting(false);
    }
  };

  const reconcileOrderRefund = async (orderId) => {
    try {
      setReconcilingId(orderId);
      const res = await API.post(`/payment/refund/${orderId}/reconcile`);
      if (res.data?.order) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data.order : o)));
      } else {
        await fetchOrders();
      }
      showAlert({
        title: "Reconciliation Complete",
        message: res.data?.message || "Refund status synchronized with Razorpay.",
        type: "success",
      });
    } catch (err) {
      showAlert({
        title: "Reconciliation Failed",
        message: err.response?.data?.message || "Unable to reconcile refunds with Razorpay.",
        type: "error",
      });
    } finally {
      setReconcilingId(null);
    }
  };

  const retryRefundNotification = async (orderId, refundId) => {
    try {
      setRetryingNotifId(orderId);
      const res = await API.post(`/payment/refund/${orderId}/retry-notification`, { refundId });
      if (res.data?.order) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data.order : o)));
      }
      showAlert({
        title: "Notification Status",
        message: res.data?.message || "Notification retry completed.",
        type: "success",
      });
    } catch (err) {
      showAlert({
        title: "Notification Error",
        message: err.response?.data?.message || "Failed to retry notification.",
        type: "error",
      });
    } finally {
      setRetryingNotifId(null);
    }
  };

  const formatRefundDate = (dateValue) => {
    if (!dateValue) return "—";
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const filtered = orders.filter((o) => {
    if (filter !== "All" && o.status !== filter) return false;
    if (refundFilter !== "All") {
      const rStatus = o.refundStatus || "none";
      if (rStatus !== refundFilter) return false;
    }
    if (!query) return true;

    const q = query.toLowerCase();
    return (
      o._id.toLowerCase().includes(q) ||
      o.customerName?.toLowerCase().includes(q) ||
      o.mobile?.includes(q) ||
      o.refundId?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <div>
          <BrandPageBadge label="Admin Orders" />
          <h1>Admin — Orders Dashboard</h1>
        </div>

        <div className="admin-controls">
          <select
            aria-label="Filter orders by status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option>All</option>
            <option>Pending</option>
            <option>Processing</option>
            <option>Shipped</option>
            <option>Delivered</option>
            <option>Cancelled</option>
            <option>StockIssue</option>
            <option>PaymentMismatch</option>
          </select>

          <select value={refundFilter} onChange={(e) => setRefundFilter(e.target.value)} aria-label="Filter by refund status">
            <option value="All">All Refunds</option>
            <option value="none">No Refund</option>
            <option value="pending">Refund Pending</option>
            <option value="processing">Refund Processing</option>
            <option value="processed">Refund Processed</option>
            <option value="failed">Refund Failed</option>
          </select>

          <input
            aria-label="Search orders by ID, customer name, mobile, or refund ID"
            placeholder="Search by ID, name, mobile, or refund ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <button type="button" className="refresh-btn" onClick={fetchOrders}>
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="empty">Loading orders…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">No orders found</div>
      ) : (
        <div className="orders-table-wrapper">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Items</th>
                <th>Status</th>
                <th>Refund</th>
                <th>Placed At</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((o) => {
                const remainingRefundable = getRemainingRefundable(o);
                const hasAttempt = Boolean(o.activeRefundAttempt);
                const hasRefund = (o.refundStatus && o.refundStatus !== "none") || hasAttempt;
                const refundList = Array.isArray(o.refunds) ? o.refunds : [];
                const latestRefund = refundList.length > 0 ? refundList[refundList.length - 1] : null;
                const refundDate = o.refundProcessedAt || o.refundFailedAt || o.refundInitiatedAt || o.activeRefundAttempt?.startedAt;
                const notifFailedStage =
                  latestRefund?.notifications?.processed?.status === "failed"
                    ? "Processed Email Failed"
                    : latestRefund?.notifications?.initiated?.status === "failed"
                      ? "Initiated Email Failed"
                      : latestRefund?.notifications?.failedAdmin?.status === "failed"
                        ? "Admin Alert Email Failed"
                        : null;
                const canIssueRefund =
                  Boolean(o.razorpayPaymentId) &&
                  o.status !== "PendingPayment" &&
                  o.status !== "ProcessingPayment" &&
                  remainingRefundable > 0 &&
                  !hasAttempt &&
                  !["pending", "processing"].includes(o.refundStatus);

                return (
                <tr key={o._id}>
                  <td>
                    <b>#{o._id.slice(-6)}</b>
                    <div className="small">{o._id}</div>
                  </td>

                  <td>
                    <b>{o.customerName}</b>
                    <div className="small">{o.mobile}</div>
                    <div className="small">{o.address}</div>
                    {o.pincode && <div className="small">PIN: {o.pincode}</div>}
                    {o.deliveryEstimate?.label && (
                      <div className="small">
                        Est. Delivery: {formatDeliveryEstimateSummary(o.deliveryEstimate).detailText}
                      </div>
                    )}
                    {o.deliveryInstructions && (
                      <div className="admin-order-instruction-box">
                        <i>"{o.deliveryInstructions}"</i>
                      </div>
                    )}
                  </td>

                  <td>
                    <b>₹{o.totalAmount}</b>
                    {typeof o.subtotal === "number" && (
                      <div className="small">
                        Subtotal: ₹{o.subtotal}
                        <br />
                        Shipping: {Number(o.shippingCharge || 0) === 0 ? "Free" : `₹${o.shippingCharge}`}
                      </div>
                    )}
                  </td>

                  <td className="items-cell">
                    {o.items.slice(0, 3).map((it) => (
                      <div className="item-row" key={it._id}>
                        <img
                          src={getSafeImageSrc(it.image)}
                          alt={it.name}
                          onError={handleImageFallback}
                        />
                        <span>{it.name} x{it.quantity}</span>
                      </div>
                    ))}
                    {o.items.length > 3 && (
                      <span className="more-items">+ {o.items.length - 3} more</span>
                    )}
                  </td>

                  <td>
                    <div className={`status-badge ${o.status.toLowerCase()}`}>
                      {o.status}
                    </div>
                  </td>

                  <td className="refund-cell">
                    {hasRefund ? (
                      <div className="admin-refund-summary">
                        {o.refundStatus && o.refundStatus !== "none" && (
                          <span className={`refund-badge ${o.refundStatus}`}>
                            {o.refundStatus}
                          </span>
                        )}
                        {o.refundId && (
                          <div className="small"><b>ID:</b> {o.refundId}</div>
                        )}
                        <div className="small">
                          <b>Refunded:</b> ₹{o.refundAmount || 0}
                          {Number(o.refundAmount) > 0 && Number(o.refundAmount) < Number(o.totalAmount) ? " (Partial)" : ""}
                        </div>
                        {latestRefund?.status === "failed" && (
                          <div className="small"><b>Failed Attempt:</b> ₹{latestRefund.amount}</div>
                        )}
                        {refundDate && (
                          <div className="small"><b>Date:</b> {formatRefundDate(refundDate)}</div>
                        )}
                        {o.activeRefundAttempt && (
                          <div className="refund-failure-alert">
                            <b>{o.activeRefundAttempt.status === "uncertain" ? "Outcome Uncertain — Reconcile Required" : "Refund Attempt Active"}</b>
                            <div>Attempt: {o.activeRefundAttempt.attemptId} (₹{o.activeRefundAttempt.amount})</div>
                            {o.activeRefundAttempt.errorMessage && <div>{o.activeRefundAttempt.errorMessage}</div>}
                          </div>
                        )}
                        {!o.activeRefundAttempt && (o.refundStatus === "failed" || o.refundNotificationNeedsAttention) && (
                          <div className="refund-failure-alert">
                            <b>Manual Attention Required</b>
                            {o.refundFailureReason && <div>{o.refundFailureReason}</div>}
                          </div>
                        )}
                        {notifFailedStage && (
                          <div className="refund-email-warning">
                            <span>{notifFailedStage}</span>
                            <button
                              type="button"
                              className="retry-email-btn"
                              disabled={retryingNotifId === o._id}
                              onClick={() => retryRefundNotification(o._id, latestRefund.refundId)}
                            >
                              {retryingNotifId === o._id ? "Retrying..." : "Retry Email"}
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="small muted-refund">No refund</span>
                    )}
                  </td>

                  <td>{new Date(o.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>

                  <td className="admin-actions-cell">
                    <select
                      aria-label={`Update status for order ${o._id.slice(-6)}`}
                      value={o.status}
                      disabled={savingId === o._id || o.status === "Cancelled" || o.status === "Delivered"}
                      onChange={(e) => handleStatusChange(o._id, e.target.value, o.status)}
                    >
                      {(o.status === "StockIssue" || o.status === "PaymentMismatch" || o.status === "ProcessingPayment") && (
                        <option value={o.status}>{o.status} (Review)</option>
                      )}
                      {o.status !== "StockIssue" && o.status !== "PaymentMismatch" && o.status !== "ProcessingPayment" && (
                        <>
                          <option>Pending</option>
                          <option>Processing</option>
                          <option>Shipped</option>
                          <option>Delivered</option>
                        </>
                      )}
                      <option>Cancelled</option>
                    </select>

                    {canIssueRefund && (
                      <button
                        type="button"
                        className="issue-refund-btn"
                        onClick={() => openRefundModal(o)}
                      >
                        Issue Refund
                      </button>
                    )}

                    {hasAttempt && (
                      <button
                        type="button"
                        className="reconcile-refund-btn"
                        disabled={reconcilingId === o._id}
                        onClick={() => reconcileOrderRefund(o._id)}
                      >
                        {reconcilingId === o._id ? "Reconciling..." : "Reconcile Refund"}
                      </button>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {refundTarget && (
        <div className="admin-refund-modal-overlay">
          <form className="admin-refund-modal" onSubmit={submitRefund}>
            <h3>Issue Razorpay Refund</h3>
            <p className="small">
              Order #{refundTarget._id.slice(-6)} · Paid ₹{refundTarget.totalAmount} · Remaining ₹{getRemainingRefundable(refundTarget)}
            </p>

            <label className="admin-refund-label">
              Refund Amount (INR)
              <input
                type="number"
                step="0.01"
                min="1"
                max={getRemainingRefundable(refundTarget)}
                value={refundAmountInput}
                onChange={(e) => setRefundAmountInput(e.target.value)}
                required
              />
            </label>

            <label className="admin-refund-label">
              Reason / Note (Optional)
              <input
                type="text"
                maxLength={250}
                placeholder="e.g. Customer cancelled order"
                value={refundReasonInput}
                onChange={(e) => setRefundReasonInput(e.target.value)}
              />
            </label>

            <div className="admin-refund-modal-actions">
              <button type="submit" className="confirm-refund-btn" disabled={refundSubmitting}>
                {refundSubmitting ? "Processing..." : "Confirm Refund"}
              </button>
              <button
                type="button"
                className="cancel-refund-modal-btn"
                onClick={() => setRefundTarget(null)}
                disabled={refundSubmitting}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
