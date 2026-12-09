import React, { useEffect, useState, useContext } from "react";
import API from "../api";
import "../styles/AdminDashboard.css";
import { AuthContext } from "../context/AuthContext";
import { ModalContext } from "../context/ModalContext";
import { STORE_CATEGORIES, formatCategoryLabel, getSafeImageSrc, handleImageFallback } from "../utils/productHelpers";
import { BrandPageBadge } from "../components/BrandCrest";
import AdminHomepageManager from "../components/AdminHomepageManager";
import { useNavigate } from "react-router-dom";

const Admin = () => {
  const { user, authLoaded } = useContext(AuthContext);
  const { showAlert, showConfirm } = useContext(ModalContext);
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(STORE_CATEGORIES);
  const [subList, setSubList] = useState([]);
  const [activeTab, setActiveTab] = useState("catalog");

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterSub, setFilterSub] = useState("");

  const [imageFile, setImageFile] = useState(null);
  const [additionalFiles, setAdditionalFiles] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    category: "",
    subcategory: "",
    image: "",
    imagesInput: "",
    mrp: "",
    price: "",
    stock: "",
    description: "",
  });

  useEffect(() => {
    if (!authLoaded) return;

    if (!user) return navigate("/login");
    if (!user.isAdmin) {
      showAlert({
        title: "Access Denied",
        message: "Only admins can access this page.",
        type: "error",
        onConfirm: () => navigate("/")
      });
      return;
    }

    fetchProducts();
    fetchCategories();
  }, [authLoaded, user, navigate, showAlert]);

  const fetchProducts = async () => {
    try {
      const res = await API.get("/products");
      setProducts(res.data);
    } catch (err) {
      console.error("Failed to load products list:", err);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await API.get("/categories");
      setCategories(res.data);
    } catch (err) {
      console.error("Failed to load categories list:", err);
    }
  };

  const handleCategoryChange = (cat) => {
    setForm({ ...form, category: cat, subcategory: "" });
    setSubList(categories[cat] || []);
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      showAlert({ title: "Validation Error", message: "Product Name is required", type: "error" });
      return false;
    }
    if (!form.category) {
      showAlert({ title: "Validation Error", message: "Please select a Category", type: "error" });
      return false;
    }
    if (!form.subcategory) {
      showAlert({ title: "Validation Error", message: "Please select a Subcategory", type: "error" });
      return false;
    }
    
    const parsedMrp = parseFloat(form.mrp);
    const parsedPrice = parseFloat(form.price);
    const parsedStock = parseInt(form.stock, 10);

    if (isNaN(parsedMrp) || parsedMrp <= 0) {
      showAlert({ title: "Validation Error", message: "MRP must be a valid positive number", type: "error" });
      return false;
    }
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      showAlert({ title: "Validation Error", message: "Selling Price must be a valid positive number", type: "error" });
      return false;
    }
    if (parsedPrice > parsedMrp) {
      showAlert({ title: "Validation Error", message: "Selling price cannot exceed the original MRP price", type: "error" });
      return false;
    }
    if (isNaN(parsedStock) || parsedStock < 0) {
      showAlert({ title: "Validation Error", message: "Stock quantity cannot be negative", type: "error" });
      return false;
    }
    if (!editMode && !imageFile && !form.image) {
      showAlert({ title: "Validation Error", message: "Please select a primary product image file to upload", type: "error" });
      return false;
    }
    if (imageFile && (!["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) || imageFile.size > 5 * 1024 * 1024)) {
      showAlert({ title: "Image Validation", message: "Choose a JPG, PNG or WebP image smaller than 5 MB.", type: "error" });
      return false;
    }
    if (additionalFiles.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      showAlert({ title: "Image Validation", message: "All additional images must be JPG, PNG or WebP smaller than 5 MB.", type: "error" });
      return false;
    }
    const extraUrls = form.imagesInput
      ? form.imagesInput.split(",").map((url) => url.trim()).filter(Boolean)
      : [];
    if (extraUrls.some((url) => !/^https:\/\//i.test(url) && !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(url))) {
      showAlert({ title: "Image Validation", message: "All additional image URLs must use HTTPS.", type: "error" });
      return false;
    }
    if (form.image && !/^https:\/\//i.test(form.image) && !/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(form.image)) {
      showAlert({ title: "Image Validation", message: "Primary image must be a valid HTTPS image URL.", type: "error" });
      return false;
    }
    return true;
  };

  const uploadSingleFile = async (file) => {
    if (!file) return null;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
      throw new Error("Choose a JPG, PNG or WebP image smaller than 5 MB.");
    }

    try {
      const sigRes = await API.post("/products/upload-signature", {
        fileType: file.type,
        fileSize: file.size,
      });
      const { signature, timestamp, apiKey, cloudName, folder, allowed_formats } = sigRes.data || {};
      if (!signature || !timestamp || !apiKey || !cloudName) {
        throw new Error("Server failed to authorize image upload.");
      }

      const data = new FormData();
      data.append("file", file);
      data.append("api_key", apiKey);
      data.append("timestamp", String(timestamp));
      data.append("signature", signature);
      if (folder) data.append("folder", folder);
      if (allowed_formats) data.append("allowed_formats", allowed_formats);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: data,
      });

      const uploaded = await res.json();
      if (uploaded.secure_url) return uploaded.secure_url;
      throw new Error(uploaded.error?.message || "Image upload failed. Please retry after checking Cloudinary upload settings.");
    } catch (err) {
      console.error("Signed Cloudinary upload failed:", err);
      const serverMsg = err.response?.data?.message || err.message;
      throw new Error(serverMsg || "Image upload failed. Please retry after checking Cloudinary upload settings.");
    }
  };

  const uploadAllImages = async () => {
    let primaryUrl = form.image;
    if (imageFile) {
      primaryUrl = await uploadSingleFile(imageFile);
    }

    let extraUrls = form.imagesInput
      ? form.imagesInput.split(",").map((url) => url.trim()).filter(Boolean)
      : [];

    if (additionalFiles && additionalFiles.length > 0) {
      const uploadedExtras = await Promise.all(
        additionalFiles.map((file) => uploadSingleFile(file))
      );
      extraUrls = [...extraUrls, ...uploadedExtras.filter(Boolean)];
    }

    return { primaryUrl, extraUrls };
  };

  const handleAdd = async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const { primaryUrl, extraUrls } = await uploadAllImages();
      if (!primaryUrl) {
        showAlert({
          title: "Upload Error",
          message: "Primary image upload failed. Check file format.",
          type: "error"
        });
        setSubmitting(false);
        return;
      }

      const finalForm = {
        name: form.name,
        category: form.category,
        subcategory: form.subcategory,
        image: primaryUrl,
        images: Array.from(new Set([primaryUrl, ...extraUrls])),
        mrp: Number(form.mrp),
        price: Number(form.price),
        stock: Number(form.stock),
        description: form.description || "",
      };
      await API.post("/products/add", finalForm);

      resetForm();
      fetchProducts();
      showAlert({
        title: "Success",
        message: "Product added successfully with all images!",
        type: "success"
      });
    } catch (err) {
      console.error("Failed to add product:", err);
      showAlert({
        title: "Error",
        message: err.response?.data?.message || err.message || "Failed to create product record",
        type: "error"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const editProduct = (p) => {
    setEditMode(true);
    setEditId(p._id);
    setForm({
      ...p,
      imagesInput: p.images ? p.images.join(", ") : ""
    });
    setSubList(categories[p.category] || []);
  };

  const handleUpdate = async () => {
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const { primaryUrl, extraUrls } = await uploadAllImages();
      const finalForm = {
        name: form.name,
        category: form.category,
        subcategory: form.subcategory,
        image: primaryUrl || form.image,
        images: Array.from(new Set([primaryUrl || form.image, ...extraUrls])),
        mrp: Number(form.mrp),
        price: Number(form.price),
        stock: Number(form.stock),
        description: form.description || "",
      };

      await API.put(`/products/${editId}`, finalForm);

      resetForm();
      fetchProducts();
      showAlert({
        title: "Success",
        message: "Product details updated successfully!",
        type: "success"
      });
    } catch (err) {
      console.error("Failed to update product:", err);
      showAlert({
        title: "Error",
        message: err.response?.data?.message || err.message || "Failed to save product details",
        type: "error"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const deleteProduct = async (id) => {
    showConfirm({
      title: "Delete Product",
      message: "Are you sure you want to delete this product? This action is permanent.",
      type: "warning",
      confirmText: "Yes, Delete",
      onConfirm: async () => {
        try {
          await API.delete(`/products/${id}`);
          fetchProducts();
          showAlert({
            title: "Deleted",
            message: "Product deleted successfully!",
            type: "success"
          });
        } catch (err) {
          console.error("Failed to delete product:", err);
          showAlert({
            title: "Error",
            message: "Failed to delete product from database",
            type: "error"
          });
        }
      }
    });
  };

  const resetForm = () => {
    setForm({
      name: "",
      category: "",
      subcategory: "",
      image: "",
      imagesInput: "",
      mrp: "",
      price: "",
      stock: "",
      description: "",
    });
    setEditMode(false);
    setEditId("");
    setImageFile(null);
    setAdditionalFiles([]);
  };

  // FILTER & SEARCH
  const filteredProducts = products.filter((p) => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchCategory = filterCategory === "All" || p.category === filterCategory;
    const matchSub = !filterSub || p.subcategory === filterSub;
    return matchSearch && matchCategory && matchSub;
  });

  if (!authLoaded) return <div className="admin-loading">Checking administrative privileges...</div>;

  return (
    <div className="admin-dashboard">
      {/* HEADER */}
      <div className="admin-header">
        <div>
          <BrandPageBadge label="Storefront Admin" />
          <h1>Admin Storefront Dashboard</h1>
          <p>Manage all religious items catalog, prices, stock inventory, and homepage layout</p>
        </div>

        <div className="admin-section-tabs" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "catalog"}
            className={`admin-section-tab ${activeTab === "catalog" ? "active" : ""}`}
            onClick={() => setActiveTab("catalog")}
          >
            Product Catalog
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "homepage"}
            className={`admin-section-tab ${activeTab === "homepage" ? "active" : ""}`}
            onClick={() => setActiveTab("homepage")}
          >
            Homepage Management
          </button>
        </div>
      </div>

      {activeTab === "homepage" ? (
        <AdminHomepageManager />
      ) : (
        <div className="admin-content">

        {/* LEFT: ADD / EDIT PRODUCT FORM */}
        <div className="admin-form-box">
          <h2 className="form-box-title">{editMode ? "Edit Product Details" : "Add New Product"}</h2>

          <div className="admin-form-field">
            <label className="admin-field-label">Product Name</label>
            <input
              placeholder="e.g. Olive Wood Rosary"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="admin-form-field">
            <label className="admin-field-label">Category</label>
            <select value={form.category} onChange={(e) => handleCategoryChange(e.target.value)}>
              <option value="">Select Category</option>
              {Object.keys(categories).map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="admin-form-field">
            <label className="admin-field-label">Subcategory</label>
            <select
              value={form.subcategory}
              onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
              disabled={!form.category}
            >
              <option value="">Select Subcategory</option>
              {subList.map((sub) => (
                <option key={sub} value={sub}>{formatCategoryLabel(sub)}</option>
              ))}
            </select>
          </div>

          <div className="admin-form-field-row">
            <div className="admin-form-field">
              <label className="admin-field-label">MRP (Original Price)</label>
              <input
                placeholder="₹ MRP"
                value={form.mrp}
                onChange={(e) => setForm({ ...form, mrp: e.target.value })}
              />
            </div>
            <div className="admin-form-field">
              <label className="admin-field-label">Selling Price</label>
              <input
                placeholder="₹ Selling Price"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
          </div>

          <div className="admin-form-field">
            <label className="admin-field-label">Stock Quantity</label>
            <input
              placeholder="e.g. 50"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </div>

          <div className="admin-form-field">
            <label className="admin-field-label">Product Description</label>
            <textarea
              placeholder="Write product specifications and dimensions..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows="3"
            />
          </div>

          <div className="admin-form-field">
            <label className="admin-field-label">Additional Image URLs (Comma Separated)</label>
            <input
              placeholder="https://example.com/img1.jpg, https://example.com/img2.jpg"
              value={form.imagesInput || ""}
              onChange={(e) => setForm({ ...form, imagesInput: e.target.value })}
            />
          </div>

          <div className="admin-form-field file-upload-field">
            <label className="admin-field-label">Main Product Image File</label>
            <input type="file" data-testid="main-image-input" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImageFile(e.target.files[0])} className="file-input" />
            <span className="file-help-text">JPG, PNG, or WebP formats supported (max 5 MB).</span>
          </div>

          <div className="admin-form-field file-upload-field">
            <label className="admin-field-label">Additional Product Image Files (Multiple)</label>
            <input 
              type="file" 
              data-testid="extra-images-input"
              accept="image/jpeg,image/png,image/webp"
              multiple 
              onChange={(e) => setAdditionalFiles(Array.from(e.target.files))} 
              className="file-input" 
            />
            <span className="file-help-text">Select multiple extra images at once to upload for this product.</span>
          </div>

          {(imageFile || form.image) && (
            <div className="preview-container">
              <label className="admin-field-label">Image Preview</label>
              <img
                src={imageFile ? URL.createObjectURL(imageFile) : form.image}
                className="preview-img"
                alt="preview"
              />
            </div>
          )}

          <div className="admin-form-actions">
            {editMode ? (
              <button className="btn purple" onClick={handleUpdate} disabled={submitting}>
                {submitting ? "Uploading & Saving..." : "Save Changes"}
              </button>
            ) : (
              <button className="btn purple" onClick={handleAdd} disabled={submitting}>
                {submitting ? "Uploading & Adding..." : "Add Product"}
              </button>
            )}

            {editMode && (
              <button className="btn gray" onClick={resetForm} disabled={submitting}>
                Cancel Edit
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: PRODUCT LIST */}
        <div className="admin-product-list">
          {/* SEARCH + FILTERS */}
          <div className="admin-filters">
            <input
              className="search-bar"
              placeholder="Search catalog products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setFilterSub("");
              }}
            >
              <option value="All">All Categories</option>
              {Object.keys(categories).map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
            </select>

            {filterCategory !== "All" && (
              <select value={filterSub} onChange={(e) => setFilterSub(e.target.value)}>
                <option value="">All Subcategories</option>
                {categories[filterCategory]?.map((sub) => (
                  <option key={sub}>{sub}</option>
                ))}
              </select>
            )}
          </div>

          {/* PRODUCT GRID */}
          <div className="admin-grid">
            {filteredProducts.map((p) => (
              <div className="admin-card" key={p._id}>
                <img
                  src={getSafeImageSrc(p.image)}
                  alt={p.name}
                  loading="lazy"
                  onError={handleImageFallback}
                />

                <h4>{p.name}</h4>
                <p className="price">₹{p.price} <span className="admin-mrp-strike">₹{p.mrp}</span></p>
                <p className="admin-stock-display">Stock: <strong>{p.stock}</strong></p>

                <div className="actions">
                  <button className="btn small purple" onClick={() => editProduct(p)} disabled={submitting}>
                    Edit
                  </button>
                  <button className="btn small red" onClick={() => deleteProduct(p._id)} disabled={submitting}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
      )}
    </div>
  );
};

export default Admin;
