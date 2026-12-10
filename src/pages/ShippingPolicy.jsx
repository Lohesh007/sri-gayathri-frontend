import React from "react";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { DELIVERY_ZONE_GUIDES, ESTIMATED_DELIVERY_DISCLAIMER } from "../utils/deliveryZones";
import "../styles/AboutContact.css";

const ShippingPolicy = () => {
  return (
    <div className="contact-page-wrapper">
      <section className="about-hero">
        <div className="about-hero-overlay">
          <h1 className="about-hero-title">Shipping &amp; Delivery Policy</h1>
          <p className="about-hero-subtitle">{STORE_FULL_NAME} · Velankanni, Tamil Nadu</p>
        </div>
      </section>

      <div className="policy-content-container">
        <div className="about-card policy-card">
          <h2 className="policy-heading">1. Destinations, Shipping Charges &amp; Order Summary</h2>
          <p>
            We dispatch across India from our store in Velankanni, Nagapattinam, Tamil Nadu (PIN 611111).
            A flat <strong>₹50 shipping charge</strong> applies to orders with an eligible cart
            subtotal below <strong>₹1,000</strong>. Orders of <strong>₹1,000 and above</strong> qualify
            for <strong>free shipping (₹0)</strong>. Your full breakdown (Subtotal, Shipping, Total) is
            shown clearly before payment confirmation.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">2. Delivery Zones &amp; Estimated Delivery Timeframes</h2>
          <p>
            Orders are verified and prepared at our store in Velankanni. Orders are not packed or
            dispatched on Sundays or public holidays. Estimated delivery timeframes by destination zone:
          </p>
          <ul>
            {DELIVERY_ZONE_GUIDES.map((zone) => (
              <li key={zone.zone}>
                <strong>{zone.zoneName}:</strong> {zone.label}
              </li>
            ))}
          </ul>
          <p>{ESTIMATED_DELIVERY_DISCLAIMER}</p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">3. Order Status &amp; Updates</h2>
          <p>
            You can view your current order stage anytime on the <strong>My Orders</strong> page
            after logging in. For dispatch inquiries, please contact us directly by phone, WhatsApp,
            or email.
          </p>
        </div>

        <div className="about-card policy-card">
          <h2 className="policy-heading">4. Delivery Support</h2>
          <p>
            If you encounter delays or issues with delivery, please reach out directly:
            <br />
            <strong>Email:</strong>{" "}
            <a href="mailto:loheshwaran311@gmail.com">loheshwaran311@gmail.com</a>
            <br />
            <strong>Phone:</strong> <a href="tel:+919597580853">+91 95975 80853</a>
            <br />
            <strong>WhatsApp:</strong>{" "}
            <a href="https://wa.me/919842004217" target="_blank" rel="noopener noreferrer">
              +91 98420 04217
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ShippingPolicy;
