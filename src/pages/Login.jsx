// src/pages/Login.jsx
import React, { useState, useContext, useEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import API from "../api";
import { EyeIcon, EyeOffIcon } from "../components/Icons";
import { BrandCrestFull } from "../components/BrandCrest";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import "../styles/Auth.css";
import { Link, useNavigate, useLocation } from "react-router-dom";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useContext(AuthContext);
  const { showAlert } = useContext(ModalContext);

  const [form, setForm] = useState({
    credential: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("expired") === "true") {
      showAlert({
        title: "Session Expired",
        message: "Your session has expired. Please log in again.",
        type: "warning"
      });
      navigate("/login", { replace: true });
    }
  }, [location, showAlert, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!form.credential || !form.password) {
      setMessage("Please fill all fields");
      return;
    }

    try {
      setLoading(true);
      setMessage("Logging in...");

      const res = await API.post("/users/login", { ...form, rememberMe });

      if (res.data.user?.isVerified === false) {
        setMessage("Please verify your email before logging in.");
        return;
      }

      login(res.data.user, res.data.token, rememberMe);
      navigate("/");
    } catch (err) {
      setMessage(err.response?.data?.message || "Invalid credentials. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        {/* Top Logo */}
        <BrandCrestFull className="auth-brand-crest" />
        <h1 className="auth-title">{STORE_FULL_NAME}</h1>
        <h2 className="auth-heading">Welcome Back</h2>

        {message && <p className="auth-message">{message}</p>}

        <form onSubmit={handleLogin} className="auth-form">
          <div className="input-group">
            <input
              type="text"
              aria-label="Email or Mobile Number"
              placeholder="Email or Mobile Number"
              value={form.credential}
              onChange={(e) =>
                setForm({ ...form, credential: e.target.value })
              }
              className="auth-input"
              required
            />
          </div>

          <div className="input-group password-group">
            <input
              type={showPassword ? "text" : "password"}
              aria-label="Password"
              placeholder="Password"
              value={form.password}
              onChange={(e) =>
                setForm({ ...form, password: e.target.value })
              }
              className="auth-input password"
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

          <div className="auth-extras-row">
            <label className="remember-me-label">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember Me
            </label>
          </div>

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? "Please Wait..." : "Login"}
          </button>
        </form>

        <div className="auth-links">
          <p>
            <Link to="/forgot-password" className="auth-inline-link">
              Forgot Password?
            </Link>
          </p>

          <p>
            Don’t have an account?{" "}
            <Link to="/signup" className="auth-inline-link">
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
