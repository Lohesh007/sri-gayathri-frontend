import React from "react";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import "../styles/AboutContact.css";

const Terms = () => {
  return (
    <div className="contact-page-wrapper">
      <section className="about-hero">
        <div className="about-hero-overlay">
          <h1 className="about-hero-title">Terms &amp; Conditions</h1>
          <p className="about-hero-subtitle">{STORE_FULL_NAME} · Velankanni, Tamil Nadu</p>
        </div>
      </section>

      <div className="policy-content-container">
        <div className="about-card policy-card">
          <h2 className="policy-heading">1. Introduction</h2>
          <p>
            Welcome to {STORE_FULL_NAME}. By visiting our website and using our storefront, you
            agree to follow these terms and conditions.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">2. Product Listings &amp; Pricing</h2>
          <p>
            We strive to provide accurate details and photographs of our religious items. Minor
            variations in finish or color may occur due to hand craftsmanship and display settings.
            We reserve the right to update availability or correct pricing errors at any time.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">3. Secure Checkout</h2>
          <p>
            All online checkout payments are processed through Razorpay. You agree to provide
            accurate contact, billing, and shipping details for all orders placed at our store.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">4. Governing Law</h2>
          <p>
            These terms are governed by the laws of India. Any disputes arising under these terms
            shall be subject to the jurisdiction of the courts in Tamil Nadu, India.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Terms;
