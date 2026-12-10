// src/components/Navbar.jsx
import React, { useContext, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { useCatalog } from "../context/CatalogContext";
import {
  STORE_NAME,
  STORE_FULL_NAME,
  getSafeImageSrc,
  handleImageFallback,
  isStorefrontVisibleProduct,
} from "../utils/productHelpers";
import { MenuIcon, CloseIcon, SearchIcon } from "./Icons";
import "../styles/Navbar.css";
import logo from "../assets/logo.png";

const Navbar = () => {
  const { user, logout, cartCount } = useContext(AuthContext);
  const { showConfirm } = useContext(ModalContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Check if current path belongs to auth routines
  const isAuthPage = ["/login", "/signup", "/forgot-password", "/reset", "/verify-email"].some(
    (path) => location.pathname.startsWith(path)
  );

  // Hide navbar search on /products page (Products page has its own search bar)
  const isProductsPage = location.pathname === "/products";

  const { products: allProducts } = useCatalog({ autoFetch: !isAuthPage });

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    if (!val.trim()) {
      setSuggestions([]);
      return;
    }
    const query = val.toLowerCase().trim();
    const filtered = allProducts
      .filter((p) => isStorefrontVisibleProduct(p) && (p.name || "").toLowerCase().includes(query))
      .sort((a, b) => {
        const aName = (a.name || "").toLowerCase();
        const bName = (b.name || "").toLowerCase();
        const aStarts = aName.startsWith(query);
        const bStarts = bName.startsWith(query);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return aName.localeCompare(bName);
      })
      .slice(0, 8);
    setSuggestions(filtered);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setShowSuggestions(false);
      setMenuOpen(false);
    }
  };

  const handleLogout = () => {
    setMenuOpen(false);
    showConfirm({
      title: "Confirm Logout",
      message: "Are you sure you want to log out?",
      type: "warning",
      confirmText: "Yes, Logout",
      onConfirm: () => {
        logout();
        navigate("/login");
      },
    });
  };

  const tickerItems = [
    { label: "OFFICIAL STORE:", text: `${STORE_FULL_NAME} · Velankanni, Nagapattinam, Tamil Nadu` },
    { label: "DEVOTIONAL GIFTS:", text: "Rosaries, Statues, Photos, Crosses & Keychains" },
    { label: "BULK & PARISH INQUIRIES:", text: "WhatsApp +91 98420 04217" },
  ];

  return (
    <>
      <nav className="navbar" aria-label="Primary navigation">
        {/* LOGO + TITLE */}
        <Link to="/" className="nav-left" onClick={() => setMenuOpen(false)}>
          <img src={logo} alt={`${STORE_NAME} logo`} className="nav-logo" />
          <span className="nav-title">{STORE_NAME}</span>
        </Link>

        {/* SEARCH BAR — Hidden on /products page to avoid duplicate search bar */}
        {!isAuthPage && !isProductsPage && (
          <div className="nav-search-container">
            <form onSubmit={handleSearchSubmit} className="nav-search-form" role="search">
              <SearchIcon size={16} className="nav-search-icon" />
              <input
                type="search"
                aria-label="Search religious products"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              />
            </form>
            {showSuggestions && suggestions.length > 0 && (
              <div className="search-suggestions-dropdown" role="listbox" aria-label="Search suggestions">
                {suggestions.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    className="suggestion-item"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      navigate(`/product/${p._id}`);
                      setSearchQuery("");
                      setShowSuggestions(false);
                    }}
                  >
                    <img
                      src={getSafeImageSrc(p.image)}
                      alt={p.name}
                      onError={handleImageFallback}
                    />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HAMBURGER BUTTON - mobile */}
        <button
          type="button"
          className="hamburger"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
        </button>

        {/* NAV LINKS */}
        <ul className={`nav-links ${menuOpen ? "open" : ""}`}>
          <li><Link to="/" onClick={() => setMenuOpen(false)}>Home</Link></li>
          <li><Link to="/products" onClick={() => setMenuOpen(false)}>Products</Link></li>
          <li><Link to="/about" onClick={() => setMenuOpen(false)}>About</Link></li>
          <li><Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link></li>

          {user ? (
            <>
              {!user.isAdmin && (
                <>
                  <li>
                    <Link to="/cart" onClick={() => setMenuOpen(false)}>
                      Cart {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
                    </Link>
                  </li>
                  <li><Link to="/orders" onClick={() => setMenuOpen(false)}>Orders</Link></li>
                </>
              )}

              {user.isAdmin && (
                <>
                  <li><Link to="/admin" onClick={() => setMenuOpen(false)}>Admin Products</Link></li>
                  <li><Link to="/admin/orders" onClick={() => setMenuOpen(false)}>Admin Orders</Link></li>
                </>
              )}

              <li>
                <Link to="/profile" onClick={() => setMenuOpen(false)}>
                  Profile ({user?.username || "Account"})
                </Link>
              </li>

              <li>
                <button type="button" className="logout-btn" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li><Link to="/login" onClick={() => setMenuOpen(false)}>Login</Link></li>
              <li><Link to="/signup" onClick={() => setMenuOpen(false)}>Signup</Link></li>
            </>
          )}
        </ul>
      </nav>

      {/* ANNOUNCEMENT TICKER BAR */}
      <div className="announcement-ticker-bar">
        <div className="ticker-track">
          {[...tickerItems, ...tickerItems].map((item, idx) => (
            <React.Fragment key={idx}>
              <span className="ticker-item">
                <strong>{item.label}</strong> {item.text}
              </span>
              <span className="ticker-divider" aria-hidden="true">•</span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </>
  );
};

export default Navbar;
