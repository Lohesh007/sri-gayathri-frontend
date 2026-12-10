// src/pages/Signup.jsx
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { BrandCrestFull } from "../components/BrandCrest";
import { EyeIcon, EyeOffIcon, CheckCircleIcon, AlertCircleIcon } from "../components/Icons";
import { PasswordFeedback, evaluatePassword } from "../components/PasswordFeedback";
import "../styles/Auth.css";

const Signup = () => {
  const navigate = useNavigate();

  const [step, setStep] = useState("form"); // form | success
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    username: "",
    email: "",
    mobile: "",
    address: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Real-time Validation Checks
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);
  const isMobileValid = /^\d{10}$/.test(form.mobile);
  const { criteria } = evaluatePassword(form.password);
  const matchesConfirm = form.password !== "" && form.password === form.confirmPassword;

  const validate = () => {
    if (!form.username.trim()) return "Full Name is required";
    if (!isEmailValid) return "Please enter a valid email address";
    if (!isMobileValid) return "Mobile number must be exactly 10 digits";
    if (!form.address.trim()) return "Delivery Address is required";
    if (!criteria.length) return "Password must be at least 8 characters long";
    if (!criteria.number || !criteria.special) return "Password must meet all complexity requirements";
    if (!matchesConfirm) return "Passwords do not match";
    return null;
  };

  const handleSignup = async (e) => {
    e.preventDefault();

    const errMsg = validate();
    if (errMsg) return setMessage(errMsg);

    try {
      setLoading(true);
      setMessage("Creating your account...");

      const res = await API.post("/users/register", form);

      setMessage(res.data.message || "Signup successful! Verify your email.");
      setStep("success");

      setTimeout(() => navigate("/login"), 4000);
    } catch (err) {
      setMessage(err.response?.data?.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <BrandCrestFull className="auth-brand-crest" />
        <h1 className="auth-title">{STORE_FULL_NAME}</h1>

        {step === "form" && (
          <>
            <h2 className="auth-heading">Create Account</h2>

            {message && <p className="auth-message">{message}</p>}

            <form onSubmit={handleSignup} className="auth-form">
              <div className="input-group">
                <input
                  aria-label="Full Name"
                  className={`auth-input ${form.username ? "valid-input" : ""}`}
                  placeholder="Full Name"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                />
              </div>

              <div className="input-group">
                <input
                  aria-label="Email Address"
                  className={`auth-input ${form.email ? (isEmailValid ? "valid-input" : "invalid-input") : ""}`}
                  type="email"
                  placeholder="Email Address"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              <div className="input-group">
                <input
                  aria-label="Mobile Number (10 digits)"
                  className={`auth-input ${form.mobile ? (isMobileValid ? "valid-input" : "invalid-input") : ""}`}
                  placeholder="Mobile Number (10 digits)"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  required
                />
              </div>

              <div className="input-group">
                <textarea
                  aria-label="Full Delivery Address"
                  className={`auth-input ${form.address ? "valid-input" : ""}`}
                  placeholder="Full Delivery Address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  required
                />
              </div>

              <div className="input-group password-group">
                <input
                  aria-label="Password (minimum 8 characters)"
                  className={`auth-input password ${form.password ? (criteria.length && criteria.number && criteria.special ? "valid-input" : "invalid-input") : ""}`}
                  type={showPassword ? "text" : "password"}
                  placeholder="Password (min 8 characters)"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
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

              <PasswordFeedback password={form.password} />

              <div className="input-group password-group">
                <input
                  aria-label="Confirm Password"
                  className={`auth-input password ${form.confirmPassword ? (matchesConfirm ? "valid-input" : "invalid-input") : ""}`}
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm Password"
                  value={form.confirmPassword}
                  onChange={(e) =>
                    setForm({ ...form, confirmPassword: e.target.value })
                  }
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

              {form.confirmPassword && (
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

              <button type="submit" className="auth-btn" disabled={loading}>
                {loading ? "Creating..." : "Sign Up"}
              </button>
            </form>

            <p className="auth-links">
              Already have an account?{" "}
              <Link to="/login" className="auth-inline-link">Login</Link>
            </p>
          </>
        )}

        {step === "success" && (
          <>
            <h2 className="auth-heading">Verify Your Email</h2>
            <p className="auth-message success">{message}</p>
            <p className="auth-text">
              Please check your inbox and click the verification link.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default Signup;
