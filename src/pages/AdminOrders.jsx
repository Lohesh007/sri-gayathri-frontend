import React, { useEffect, useState, useContext, useCallback } from "react";
import API from "../api";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { useNavigate } from "react-router-dom";
import "../styles/admin-orders.css";

export default function AdminOrders() {
  const { user, authLoaded } = useContext(AuthContext);
  const { showAlert, showConfirm } = useContext(ModalContext);
  const navigate = useNavigate();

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

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get("/orders/all");
      setOrders(res.data || []);
    } catch (err) {
      showAlert({
        title: "Load Error",
        message: "Failed to load orders.",
        type: "error"
      });
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [showAlert]);

  // Redirect if NOT admin
  useEffect(() => {
    if (!authLoaded) return;
    if (!user) return navigate("/login");
    if (!user.isAdmin) {
      showAlert({
        title: "Access Denied",
        message: "Access Denied — Admin Only",
        type: "error",
        onConfirm: () => navigate("/")
      });
      return;
    }
    fetchOrders();
  }, [authLoaded, user, navigate, showAlert, fetchOrders]);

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
    return Math.max(0, Number((Number(order?.totalAmount || 0) - committed).toFixed(2)));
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
      showAlert({
        title: "Refund Error",
        message: err.response?.data?.message || "Failed to initiate Razorpay refund.",
        type: "error",
      });
    } finally {
      setRefundSubmitting(false);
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
        <h2>Admin — Orders Dashboard</h2>

        <div className="admin-controls">
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by order status">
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
            placeholder="Search by ID, name, mobile, or refund ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <button className="refresh-btn" onClick={fetchOrders}>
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
                const hasRefund = o.refundStatus && o.refundStatus !== "none";
                const refundDate = o.refundProcessedAt || o.refundFailedAt || o.refundInitiatedAt;
                const canIssueRefund =
                  Boolean(o.razorpayPaymentId) &&
                  o.status !== "PendingPayment" &&
                  remainingRefundable > 0 &&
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
                    {o.deliveryInstructions && (
                      <div className="admin-order-instruction-box">
                        <i>"{o.deliveryInstructions}"</i>
                      </div>
                    )}
                  </td>

                  <td>₹{o.totalAmount}</td>

                  <td className="items-cell">
                    {o.items.slice(0, 3).map((it) => (
                      <div className="item-row" key={it._id}>
                        <img src={it.image} alt={it.name} />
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
                        <span className={`refund-badge ${o.refundStatus}`}>
                          {o.refundStatus}
                        </span>
                        {o.refundId && (
                          <div className="small"><b>ID:</b> {o.refundId}</div>
                        )}
                        <div className="small">
                          <b>Amount:</b> ₹{o.refundAmount || 0}
                          {Number(o.refundAmount) > 0 && Number(o.refundAmount) < Number(o.totalAmount) ? " (Partial)" : ""}
                        </div>
                        <div className="small"><b>Date:</b> {formatRefundDate(refundDate)}</div>
                        {(o.refundStatus === "failed" || o.refundNotificationNeedsAttention) && (
                          <div className="refund-failure-alert">
                            <b>Manual Attention Required</b>
                            {o.refundFailureReason && <div>{o.refundFailureReason}</div>}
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
