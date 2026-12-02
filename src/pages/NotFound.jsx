import React from "react";
import { Link } from "react-router-dom";

/**
 * Fallback page displayed when a user navigates to an unknown route.
 */
const NotFound = () => {
  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "60px auto",
        padding: "40px 24px",
        textAlign: "center",
        background: "#ffffff",
        borderRadius: "12px",
        boxShadow: "0 4px 16px rgba(94, 0, 153, 0.08)",
      }}
    >
      <h1 style={{ color: "#5e0099", fontSize: "48px", marginBottom: "8px" }}>
        404
      </h1>
      <h2 style={{ color: "#2c004f", fontSize: "24px", marginBottom: "14px" }}>
        Page Not Found
      </h2>
      <p style={{ color: "#555", marginBottom: "28px", lineHeight: "1.6" }}>
        The page you are looking for does not exist or may have been moved.
      </p>
      <Link
        to="/"
        style={{
          display: "inline-block",
          padding: "12px 28px",
          background: "#5e0099",
          color: "#ffffff",
          borderRadius: "8px",
          textDecoration: "none",
          fontWeight: "600",
          border: "2px solid #D4AF37",
        }}
      >
        Back to Homepage
      </Link>
    </div>
  );
};

export default NotFound;
