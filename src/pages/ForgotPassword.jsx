// src/pages/ForgotPassword.jsx
import React, { useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { ModalContext } from "../context/ModalContext";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { BrandCrestFull } from "../components/BrandCrest";
import "../styles/Auth.css";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const { showAlert } = useContext(ModalContext);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isEmailValid) {
      showAlert({
        title: "Invalid Email",
        message: "Please enter a valid email address.",
        type: "error",
      });
      return;
    }

    try {
      setLoading(true);
      const res = await API.post("/users/forgot", { email });

      showAlert({
        title: "Link Sent",
        message: res.data.message || "A password reset link has been sent to your email.",
        type: "success",
        onConfirm: () => navigate("/login"),
      });

      setEmail("");
    } catch (err) {
      showAlert({
        title: "Error",
        message: err.response?.data?.message || "Failed to process request.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <BrandCrestFull className="auth-brand-crest" />
        <h1 className="auth-title">{STORE_FULL_NAME}</h1>
        <h2 className="auth-heading">Forgot Password</h2>

        <p className="auth-text">
          Enter your registered email and we will send you a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group">
            <input
              aria-label="Registered Email Address"
              className={`auth-input ${email ? (isEmailValid ? "valid-input" : "invalid-input") : ""}`}
              type="email"
              placeholder="Registered Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="auth-links" style={{ marginTop: 20 }}>
          Remember your password?{" "}
          <Link to="/login" className="auth-inline-link">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
