import React, { useEffect, useState, useContext, useCallback } from "react";
import API from "../api";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { useNavigate } from "react-router-dom";
import { getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
import "../styles/admin-orders.css";

export default function AdminOrders() {
  const { user, authLoaded } = useContext(AuthContext);
  const { showAlert, showConfirm } = useContext(ModalContext);
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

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

  const filtered = orders.filter((o) => {
    if (filter !== "All" && o.status !== filter) return false;
    if (!query) return true;

    const q = query.toLowerCase();
    return (
      o._id.toLowerCase().includes(q) ||
      o.customerName?.toLowerCase().includes(q) ||
      o.mobile?.includes(q)
    );
  });

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-header">
        <h1>Admin — Orders Dashboard</h1>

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

          <input
            aria-label="Search orders by ID, customer name, or mobile"
            placeholder="Search by ID, name, or mobile"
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
                <th>Placed At</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((o) => (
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
                      <div className="small">Est. Delivery: {o.deliveryEstimate.label}</div>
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

                  <td>{new Date(o.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>

                  <td>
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
