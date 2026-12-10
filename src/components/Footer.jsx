import React from "react";
import { Link } from "react-router-dom";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { BrandCrestFull } from "./BrandCrest";
import "../styles/Footer.css";

const Footer = () => {
  return (
    <footer className="footer">

      <div className="footer-main">
        
        {/* Brand Section */}
        <div className="footer-brand">
          <BrandCrestFull className="footer-brand-crest" variant="footer" />
          <h2>{STORE_FULL_NAME}</h2>
          <p>Velankanni · Nagapattinam · Tamil Nadu</p>
        </div>

        {/* Contact Section */}
        <div className="footer-section">
          <h3>Contact Us</h3>
          <a href="tel:+919597580853">Tel: +91 95975 80853</a>
          <a
            href="https://wa.me/919842004217"
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp: +91 98420 04217
          </a>
          <a
            href="https://www.instagram.com/sri_gayathri_religious/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram: @sri_gayathri_religious
          </a>
        </div>

        {/* Links Section */}
        <div className="footer-section">
          <h3>Quick Links</h3>
          <Link to="/products">Products</Link>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/orders">My Orders</Link>
        </div>

        {/* Policies Section */}
        <div className="footer-section">
          <h3>Policies</h3>
          <Link to="/terms">Terms & Conditions</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/refund-policy">Refund & Cancellation</Link>
          <Link to="/shipping-policy">Shipping & Delivery</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© 2026 {STORE_FULL_NAME}, Velankanni. All rights reserved.</p>
      </div>

    </footer>
  );
};

export default Footer;
