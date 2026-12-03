import React from "react";
import { Link } from "react-router-dom";

/**
 * Fallback page displayed when a user navigates to an unknown route.
 */
const NotFound = () => {
  return (
    <div style={{ padding: "0 var(--page-gutter)" }}>
      <div className="not-found-card">
        <h1 className="not-found-code">404</h1>
        <h2 className="not-found-title">Page Not Found</h2>
        <p className="not-found-desc">
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link to="/" className="not-found-home-btn">
          Back to Homepage
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
