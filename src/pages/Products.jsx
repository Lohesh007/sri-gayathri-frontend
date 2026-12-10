// src/pages/Products.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useCatalog } from "../context/CatalogContext";
import {
  STORE_CATEGORIES,
  formatCategoryLabel,
  normalizeSubcategoryKey,
  resolveCategoryParam,
  getSafeImageSrc,
  handleImageFallback,
  isStorefrontVisibleProduct,
} from "../utils/productHelpers";
import { SearchIcon, StarIcon, AlertCircleIcon } from "../components/Icons";
import { BrandPageBadge } from "../components/BrandCrest";
import "../styles/ecommerce.css";

const PRODUCTS_PER_PAGE = 20;

const matchesCategory = (productCategory, selectedCategory) => {
  if (selectedCategory === "All") return true;
  if (!productCategory || typeof productCategory !== "string") return false;
  const prodCat = productCategory.trim().toLowerCase();
  const selCat = selectedCategory.trim().toLowerCase();
  if (prodCat === selCat) return true;
  if (selCat === "keychain" && prodCat.includes("keychain")) return true;
  if (selCat === "others" && (prodCat === "other" || prodCat === "others")) return true;
  return false;
};

const matchesSubcategory = (productSub, selectedSub) => {
  if (!selectedSub) return true;
  if (!productSub || typeof productSub !== "string") return false;
  const prodNorm = normalizeSubcategoryKey(productSub);
  const selNorm = normalizeSubcategoryKey(selectedSub);
  if (prodNorm === selNorm) return true;
  const prodAlpha = prodNorm.replace(/[^a-z0-9]/g, "");
  const selAlpha = selNorm.replace(/[^a-z0-9]/g, "");
  return prodAlpha.includes(selAlpha) || selAlpha.includes(prodAlpha);
};

const Products = () => {
  const { products, loading, loaded, error, refetch } = useCatalog();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedSub, setSelectedSub] = useState("");
  const [sortOrder, setSortOrder] = useState("default");
  const [currentPage, setCurrentPage] = useState(1);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const categoryParam = params.get("category");
    const searchParam = params.get("search");
    const subcategoryParam = params.get("subcategory");

    setSelectedCategory(resolveCategoryParam(categoryParam));
    setSearch(searchParam || "");
    setSelectedSub(subcategoryParam ? normalizeSubcategoryKey(subcategoryParam) : "");
    setCurrentPage(1);
  }, [location.search]);

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("All");
    setSelectedSub("");
    setSortOrder("default");
    setCurrentPage(1);
    navigate("/products", { replace: true });
  };

  const getAvgRating = (p) => {
    if (!p?.reviews || p.reviews.length === 0) return null;
    const sum = p.reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / p.reviews.length).toFixed(1);
  };

  const storefrontProducts = useMemo(
    () => (Array.isArray(products) ? products.filter(isStorefrontVisibleProduct) : []),
    [products]
  );

  // Show only categories that contain visible storefront products once loaded,
  // while always preserving full lookup if accessed directly.
  const visibleCategoryKeys = useMemo(() => {
    const allKeys = Object.keys(STORE_CATEGORIES);
    if (!loaded || storefrontProducts.length === 0) {
      return ["All", ...allKeys];
    }
    const populated = allKeys.filter((cat) =>
      storefrontProducts.some((p) => matchesCategory(p.category, cat))
    );
    return ["All", ...populated];
  }, [loaded, storefrontProducts]);

  // Known subcategories for currently selected category (safe array guard prevents crash on invalid URL params).
  const activeSubcategories = useMemo(() => {
    if (selectedCategory === "All") return [];
    const subList = STORE_CATEGORIES[selectedCategory];
    if (!Array.isArray(subList)) return [];
    if (!loaded || storefrontProducts.length === 0) return subList;
    return subList.filter(
      (sub) =>
        normalizeSubcategoryKey(sub) === normalizeSubcategoryKey(selectedSub) ||
        storefrontProducts.some(
          (p) =>
            matchesCategory(p.category, selectedCategory) &&
            matchesSubcategory(p.subcategory, sub)
        )
    );
  }, [selectedCategory, selectedSub, loaded, storefrontProducts]);

  const sortedProducts = useMemo(() => {
    const filtered = storefrontProducts
      .filter((p) => {
        const nameLower = (p.name || "").toLowerCase();
        const matchName = nameLower.includes(search.toLowerCase());
        const matchCat = matchesCategory(p.category, selectedCategory);
        const matchSub = matchesSubcategory(p.subcategory, selectedSub);
        return matchName && matchCat && matchSub;
      })
      .sort((a, b) => {
        if (search.trim()) {
          const query = search.toLowerCase().trim();
          const aName = (a.name || "").toLowerCase();
          const bName = (b.name || "").toLowerCase();
          const aStarts = aName.startsWith(query);
          const bStarts = bName.startsWith(query);
          if (aStarts && !bStarts) return -1;
          if (!aStarts && bStarts) return 1;
          return aName.localeCompare(bName);
        }
        return 0;
      });

    return [...filtered].sort((a, b) => {
      if (sortOrder === "price-low") return (a.price || 0) - (b.price || 0);
      if (sortOrder === "price-high") return (b.price || 0) - (a.price || 0);
      if (sortOrder === "newest") {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      if (sortOrder === "rating") {
        const ratingA = parseFloat(getAvgRating(a)) || 0;
        const ratingB = parseFloat(getAvgRating(b)) || 0;
        return ratingB - ratingA;
      }
      return 0;
    });
  }, [storefrontProducts, search, selectedCategory, selectedSub, sortOrder]);

  const totalPages = Math.ceil(sortedProducts.length / PRODUCTS_PER_PAGE);
  const paginatedProducts = sortedProducts.slice(
    (currentPage - 1) * PRODUCTS_PER_PAGE,
    currentPage * PRODUCTS_PER_PAGE
  );

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="products-page">
      <BrandPageBadge label="Sacred Collection" />
      <h1 className="page-title gold-text">Our Products</h1>

      {/* SEARCH AND SORT BAR */}
      <div className="search-sort-bar">
        <div className="search-input-wrap">
          <SearchIcon size={17} className="search-field-icon" />
          <input
            type="search"
            aria-label="Search products by name"
            placeholder="Search products by name..."
            className="search-input"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="sort-container">
          <select
            className="sort-select"
            aria-label="Sort products"
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="default">Default Sorting</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
            <option value="rating">Top Customer Rated</option>
          </select>
        </div>
      </div>

      {/* CATEGORY TABS */}
      <div className="categories-pills-wrapper">
        <div className="categories-pills-container" role="tablist" aria-label="Product categories">
          {visibleCategoryKeys.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`category-pill ${selectedCategory === cat ? "active" : ""}`}
              onClick={() => {
                setSelectedCategory(cat);
                setSelectedSub("");
                setCurrentPage(1);
                if (cat === "All") {
                  navigate("/products", { replace: true });
                } else {
                  navigate(`/products?category=${encodeURIComponent(cat)}`, { replace: true });
                }
              }}
            >
              {cat === "All" ? "All Items" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* SUBCATEGORY PILLS (SAFE GUARD AGAINST UNKNOWN CATEGORIES) */}
      {selectedCategory !== "All" && activeSubcategories.length > 0 && (
        <div className="subcategory-pills-wrapper">
          <div className="subcategory-pills-container">
            <button
              type="button"
              className={`subcategory-pill ${selectedSub === "" ? "active" : ""}`}
              onClick={() => {
                setSelectedSub("");
                setCurrentPage(1);
                navigate(`/products?category=${encodeURIComponent(selectedCategory)}`, {
                  replace: true,
                });
              }}
            >
              All Subcategories
            </button>
            {activeSubcategories.map((sub) => {
              const normSub = normalizeSubcategoryKey(sub);
              const isSelected = normalizeSubcategoryKey(selectedSub) === normSub;
              return (
                <button
                  key={sub}
                  type="button"
                  className={`subcategory-pill ${isSelected ? "active" : ""}`}
                  onClick={() => {
                    setSelectedSub(normSub);
                    setCurrentPage(1);
                    navigate(
                      `/products?category=${encodeURIComponent(
                        selectedCategory
                      )}&subcategory=${encodeURIComponent(normSub)}`,
                      { replace: true }
                    );
                  }}
                >
                  {formatCategoryLabel(sub)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CATALOG STATUS / PRODUCTS GRID */}
      {loading && !loaded ? (
        <div className="empty-catalog-box">
          <div className="auth-loader" style={{ margin: "0 auto" }} />
          <p className="catalog-loading-text">Loading products...</p>
        </div>
      ) : error && storefrontProducts.length === 0 ? (
        <div className="empty-catalog-box animate-pop">
          <div className="empty-icon">
            <AlertCircleIcon size={40} />
          </div>
          <h3>Unable to Load Products</h3>
          <p>Please check your internet connection and try again.</p>
          <button type="button" className="clear-filters-btn" onClick={refetch}>
            Retry Loading
          </button>
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="empty-catalog-box animate-pop">
          <div className="empty-icon">
            <SearchIcon size={40} />
          </div>
          <h3>No Products Found</h3>
          <p>
            {Object.prototype.hasOwnProperty.call(STORE_CATEGORIES, selectedCategory) &&
            !search &&
            !selectedSub
              ? "No products are currently available in this category."
              : `We could not find any products matching ${
                  selectedCategory !== "All" ? `"${selectedCategory}"` : "your current filters"
                }.`}
          </p>
          <button type="button" className="clear-filters-btn" onClick={clearFilters}>
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <p className="catalog-count-label">
            Showing {(currentPage - 1) * PRODUCTS_PER_PAGE + 1}–
            {Math.min(currentPage * PRODUCTS_PER_PAGE, sortedProducts.length)} of{" "}
            {sortedProducts.length} products
          </p>

          <div className="product-grid">
            {paginatedProducts.map((product) => {
              const avgRating = getAvgRating(product);
              return (
                <article className="product-card new-card" key={product._id}>
                  <Link
                    to={`/product/${product._id}`}
                    className="product-card-media-link"
                  >
                    <div className="img-box">
                      <img
                        src={getSafeImageSrc(product.image)}
                        alt={product.name}
                        loading="lazy"
                        onError={handleImageFallback}
                      />
                    </div>
                    <h2 className="p-name">{product.name}</h2>
                  </Link>

                  <div className="product-card-meta">
                    {avgRating && (
                      <div className="card-rating">
                        <span className="star-icon" aria-hidden="true">
                          <StarIcon size={13} />
                        </span>
                        <span className="rating-val">{avgRating}</span>
                        <span className="rating-count">({product.reviews.length})</span>
                      </div>
                    )}

                    <p className="price">
                      ₹{product.price}
                      {product.mrp > product.price && (
                        <span className="mrp">₹{product.mrp}</span>
                      )}
                    </p>

                    {product.stock <= 0 ? (
                      <span className="out-of-stock-badge">Out of Stock</span>
                    ) : product.stock <= 5 ? (
                      <span className="low-stock-badge">Only {product.stock} left!</span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    className="view-btn"
                    onClick={() => navigate(`/product/${product._id}`)}
                  >
                    View Details
                  </button>
                </article>
              );
            })}
          </div>

          {/* PAGINATION CONTROLS */}
          {totalPages > 1 && (
            <div className="pagination-controls">
              <button
                type="button"
                className="page-btn"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
              >
                Previous
              </button>

              <div className="page-numbers">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    aria-current={currentPage === page ? "page" : undefined}
                    className={`page-num-btn ${currentPage === page ? "active" : ""}`}
                    onClick={() => handlePageChange(page)}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="page-btn"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Products;
