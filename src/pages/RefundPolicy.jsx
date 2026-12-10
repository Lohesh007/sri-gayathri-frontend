import React from "react";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import "../styles/AboutContact.css";

const RefundPolicy = () => {
  return (
    <div className="contact-page-wrapper">
      <section className="about-hero">
        <div className="about-hero-overlay">
          <h1 className="about-hero-title">Cancellation &amp; Refund Policy</h1>
          <p className="about-hero-subtitle">{STORE_FULL_NAME} · Velankanni, Tamil Nadu</p>
        </div>
      </section>

      <div className="policy-content-container">
        <div className="about-card policy-card">
          <h2 className="policy-heading">1. Cancellations</h2>
          <p>
            You can cancel your order before it has been shipped. To cancel, log in to your account,
            open <strong>My Orders</strong>, and click <strong>Cancel Order</strong>. Once cancelled,
            eligible online payments are refunded to your original payment method.
          </p>
          <p>
            Please note that orders cannot be cancelled online once they have been marked as{" "}
            <strong>Shipped</strong> or <strong>Delivered</strong>.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">2. Returns for Damaged or Incorrect Items</h2>
          <p>
            If your item arrives damaged, defective, or incorrect, please contact us within 7 days of
            delivery via WhatsApp (
            <a href="https://wa.me/919842004217" target="_blank" rel="noopener noreferrer">
              +91 98420 04217
            </a>
            ) or email (
            <a href="mailto:loheshwaran311@gmail.com">loheshwaran311@gmail.com</a>).
          </p>
          <p>
            Returned items should be unused and kept in their original packaging with order details.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">3. Refunds</h2>
          <p>
            Once an eligible refund is initiated with Razorpay, we will notify you by email. The
            amount is expected to be credited to your original payment method (Card, UPI, or Net
            Banking) within <strong>5–7 working days</strong>, depending on your bank or payment
            provider.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">4. Support</h2>
          <p>
            For questions regarding cancellations, returns, or refunds, please contact us:
            <br />
            <strong>Email:</strong>{" "}
            <a href="mailto:loheshwaran311@gmail.com">loheshwaran311@gmail.com</a>
            <br />
            <strong>Phone:</strong> <a href="tel:+919597580853">+91 95975 80853</a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RefundPolicy;
