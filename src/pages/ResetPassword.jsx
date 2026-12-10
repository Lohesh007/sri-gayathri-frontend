// src/pages/ResetPassword.jsx
import React, { useState, useContext, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import API from "../api";
import { ModalContext } from "../context/ModalContext";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { BrandCrestFull } from "../components/BrandCrest";
import { EyeIcon, EyeOffIcon, CheckCircleIcon, AlertCircleIcon } from "../components/Icons";
import { PasswordFeedback, evaluatePassword } from "../components/PasswordFeedback";
import "../styles/Auth.css";

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { showAlert } = useContext(ModalContext);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [tokenValidating, setTokenValidating] = useState(true);
  const [tokenError, setTokenError] = useState("");

  const { criteria } = evaluatePassword(password);
  const matchesConfirm = password !== "" && password === confirmPassword;

  // Verify Reset Token validity on mount
  useEffect(() => {
    const verifyToken = async () => {
      try {
        await API.get(`/users/reset/${token}`);
        setTokenValidating(false);
      } catch (err) {
        setTokenError(
          err.response?.data?.message || "This reset link is invalid or has already been used."
        );
        setTokenValidating(false);
      }
    };

    verifyToken();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!criteria.length || !criteria.number || !criteria.special) {
      showAlert({
        title: "Complexity Check",
        message: "Please meet all password requirements before resetting.",
        type: "error",
      });
      return;
    }

    if (!matchesConfirm) {
      showAlert({
        title: "Match Mismatch",
        message: "Confirm password does not match.",
        type: "error",
      });
      return;
    }

    try {
      setLoading(true);
      await API.post(`/users/reset/${token}`, { password });

      showAlert({
        title: "Success",
        message: "Password updated successfully!",
        type: "success",
        onConfirm: () => navigate("/login"),
      });
    } catch (err) {
      showAlert({
        title: "Reset Failed",
        message: err.response?.data?.message || "Reset failed",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  if (tokenValidating) {
    return (
      <div className="auth-container">
        <div className="auth-box">
          <BrandCrestFull className="auth-brand-crest" />
          <h1 className="auth-title">{STORE_FULL_NAME}</h1>
          <h2 className="auth-heading">Validating Link...</h2>
          <div className="auth-loader" />
        </div>
      </div>
    );
  }

  if (tokenError) {
    return (
      <div className="auth-container">
        <div className="auth-box">
          <BrandCrestFull className="auth-brand-crest" />
          <h1 className="auth-title">{STORE_FULL_NAME}</h1>
          <h2 className="auth-heading error">Link Invalid</h2>
          <p className="auth-text">{tokenError}</p>
          <button type="button" className="auth-btn" onClick={() => navigate("/login")}>
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-box">
        <BrandCrestFull className="auth-brand-crest" />
        <h1 className="auth-title">{STORE_FULL_NAME}</h1>
        <h2 className="auth-heading">Reset Password</h2>

        <p className="auth-text">Set a strong new password for your account.</p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group password-group">
            <input
              aria-label="Enter new password"
              type={showPassword ? "text" : "password"}
              className={`auth-input password ${password ? (criteria.length && criteria.number && criteria.special ? "valid-input" : "invalid-input") : ""}`}
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="password-toggle-btn"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
            </button>
          </div>

          <PasswordFeedback password={password} />

          <div className="input-group password-group">
            <input
              aria-label="Confirm new password"
              type={showConfirmPassword ? "text" : "password"}
              className={`auth-input password ${confirmPassword ? (matchesConfirm ? "valid-input" : "invalid-input") : ""}`}
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button
              type="button"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              className="password-toggle-btn"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
            </button>
          </div>

          {confirmPassword && (
            <div className={`confirm-match-label ${matchesConfirm ? "success" : "error"}`}>
              {matchesConfirm ? (
                <>
                  <CheckCircleIcon size={14} /> Passwords match
                </>
              ) : (
                <>
                  <AlertCircleIcon size={14} /> Passwords do not match
                </>
              )}
            </div>
          )}

          <button className="auth-btn" type="submit" disabled={loading}>
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>

        <p className="auth-links">
          Back to <Link to="/login" className="auth-inline-link">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default ResetPassword;
