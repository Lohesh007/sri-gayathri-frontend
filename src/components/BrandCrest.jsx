import React from "react";
import fullLogo from "../assets/logo-full.jpg";
import emblemLogo from "../assets/logo.png";
import { STORE_NAME, STORE_FULL_NAME } from "../utils/productHelpers";

/**
 * Full finalized logo crest framed inside a warm ivory & gold container
 * for generous spaces (Footer, Auth pages, About, Contact).
 */
export const BrandCrestFull = ({ className = "", variant = "card" }) => (
  <div className={`brand-crest-wrapper brand-crest--${variant} ${className}`.trim()}>
    <img
      src={fullLogo}
      alt={`${STORE_FULL_NAME} - Velankanni official logo`}
      className="brand-crest-full"
    />
  </div>
);

/**
 * Compact header crest pill combining the medallion emblem and shop title
 * for store, account, checkout, orders, and admin header sections.
 */
export const BrandPageBadge = ({ label = "Velankanni" }) => (
  <div className="brand-page-badge">
    <img
      src={emblemLogo}
      alt={STORE_NAME}
      className="brand-page-badge-emblem"
    />
    <span className="brand-page-badge-text">
      {STORE_NAME} · {label}
    </span>
  </div>
);
