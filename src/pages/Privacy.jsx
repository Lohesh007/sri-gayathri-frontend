import React from "react";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import "../styles/AboutContact.css";

const Privacy = () => {
  return (
    <div className="contact-page-wrapper">
      <section className="about-hero">
        <div className="about-hero-overlay">
          <h1 className="about-hero-title">Privacy Policy</h1>
          <p className="about-hero-subtitle">{STORE_FULL_NAME} · Velankanni, Tamil Nadu</p>
        </div>
      </section>

      <div className="policy-content-container">
        <div className="about-card policy-card">
          <h2 className="policy-heading">1. Information We Collect</h2>
          <p>
            When you register on our store or place an order, we collect the details you provide:
            name, email address, mobile number, shipping address, and delivery instructions. This
            information is used strictly to process orders and communicate order updates.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">2. Payment Security</h2>
          <p>
            Your payment card, UPI, or net banking information is not stored on our servers. All
            payment processing is handled securely by Razorpay in compliance with Payment Card
            Industry Data Security Standards (PCI-DSS).
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">3. Data Protection</h2>
          <p>
            We take reasonable security precautions to protect your personal details from
            unauthorized access, loss, or disclosure. We do not sell or trade your personal details
            to third parties.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">4. Contact Us</h2>
          <p>
            If you have any questions about this privacy policy, please contact us:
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

export default Privacy;
