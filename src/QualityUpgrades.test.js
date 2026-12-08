import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen, fireEvent, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import API from "./api";
import { AuthContext } from "./context/AuthContext";
import { ModalProvider } from "./context/ModalContext";
import { CatalogProvider } from "./context/CatalogContext";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Profile from "./pages/Profile";
import Home from "./pages/Home";
import Contact from "./pages/Contact";
import Orders from "./pages/Orders";
import AdminOrders from "./pages/AdminOrders";
import Footer from "./components/Footer";
import Login from "./pages/Login";
import About from "./pages/About";

jest.mock("react-router-dom", () => {
  if (!global.TextEncoder) {
    const { TextEncoder, TextDecoder } = require("util");
    global.TextEncoder = TextEncoder;
    global.TextDecoder = TextDecoder;
  }
  return jest.requireActual("react-router");
});

jest.mock("./api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const renderWithAppProviders = (ui, { route = "/", authOverrides = {} } = {}) => {
  const authValue = {
    user: null,
    token: null,
    login: jest.fn(),
    logout: jest.fn(),
    updateUser: jest.fn(),
    authLoaded: true,
    cartCount: 0,
    setCartCount: jest.fn(),
    ...authOverrides,
  };

  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthContext.Provider value={authValue}>
        <ModalProvider>
          <CatalogProvider>{ui}</CatalogProvider>
        </ModalProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.scrollTo = jest.fn();
});

test("Products handles unknown category query safely without crashing and displays '10 Bead Rosaries' for legacy DB items", async () => {
  const catalog = [
    {
      _id: "r1",
      name: "One Decade Finger Rosary",
      category: "Rosaries",
      subcategory: "10 beat rosaries",
      price: 50,
      mrp: 80,
      stock: 5,
      image: "https://example.com/r1.jpg",
      reviews: [],
    },
  ];
  API.get.mockResolvedValue({ data: catalog });

  renderWithAppProviders(<Products />, { route: "/products?category=InvalidCategory" });

  expect(await screen.findByText(/No Products Found/i)).toBeInTheDocument();
  expect(screen.getByText(/matching "InvalidCategory"/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Reset Filters/i }));
  expect(await screen.findByText("One Decade Finger Rosary")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "Rosaries" }));
  expect(await screen.findByRole("button", { name: "10 Bead Rosaries" })).toBeInTheDocument();
});

test("ProductDetails shows friendly error UI on 404 and strips raw markdown without fake 5.0 stars", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/products/missing-id") {
      return Promise.reject(new Error("Not found"));
    }
    return Promise.resolve({ data: [] });
  });

  const { unmount } = renderWithAppProviders(
    <Routes>
      <Route path="/product/:id" element={<ProductDetails />} />
    </Routes>,
    { route: "/product/missing-id" }
  );

  expect(await screen.findByRole("heading", { name: /Product Not Found/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Browse Products/i })).toHaveAttribute("href", "/products");
  unmount();

  API.get.mockImplementation((url) => {
    if (url === "/products/item-1") {
      return Promise.resolve({
        data: {
          _id: "item-1",
          name: "Sacred Medal",
          category: "Rosaries",
          subcategory: "10 beat rosaries",
          price: 120,
          mrp: 150,
          stock: 4,
          description: "**Handcrafted** finish for daily **prayer**.",
          image: "https://example.com/medal.jpg",
          images: ["https://example.com/medal.jpg"],
          reviews: [],
          numReviews: 0,
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(
    <Routes>
      <Route path="/product/:id" element={<ProductDetails />} />
    </Routes>,
    { route: "/product/item-1" }
  );

  expect(await screen.findByRole("heading", { name: "Sacred Medal" })).toBeInTheDocument();
  expect(screen.getByText(/10 Bead Rosaries/i)).toBeInTheDocument();
  expect(screen.getByText("Handcrafted finish for daily prayer.")).toBeInTheDocument();
  expect(screen.getByText("No customer reviews yet")).toBeInTheDocument();
  expect(screen.queryByText("5.0")).not.toBeInTheDocument();
  expect(screen.getByText(/Please/i)).toHaveTextContent(/Please log in to write a review\./i);
});

test("Cart displays total item quantity and safely validates null profile fields without crashing", async () => {
  sessionStorage.setItem("token", "tok");
  API.get.mockImplementation((url) => {
    if (url === "/cart") {
      return Promise.resolve({
        data: {
          items: [
            { _id: "c1", name: "Statue A", price: 300, quantity: 2, image: "https://example.com/s1.jpg" },
            { _id: "c2", name: "Rosary B", price: 100, quantity: 1, image: "https://example.com/s2.jpg" },
          ],
        },
      });
    }
    if (url === "/users/profile") {
      return Promise.resolve({
        data: { username: null, mobile: null, address: null },
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Cart />, { authOverrides: { token: "tok" } });

  expect(await screen.findByText(/Order Summary/i)).toBeInTheDocument();
  expect(
    screen.getByText((_content, node) => node?.tagName === "P" && node.textContent === "Items: 3")
  ).toBeInTheDocument();
  expect(
    screen.getByText((_content, node) => node?.tagName === "P" && node.textContent === "Subtotal: ₹700")
  ).toBeInTheDocument();
  expect(
    screen.getByText((_content, node) => node?.tagName === "P" && node.textContent === "Shipping: ₹50")
  ).toBeInTheDocument();
  expect(
    screen.getByText((_content, node) => node?.tagName === "P" && node.textContent === "Total: ₹750")
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Proceed to Checkout/i }));
  fireEvent.click(screen.getByRole("button", { name: /Edit Details/i }));
  fireEvent.click(screen.getByRole("button", { name: /Save Details/i }));

  expect(await screen.findByText(/Name cannot be empty/i)).toBeInTheDocument();
});

test("Profile safely renders fallback avatar when username is null or empty", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/users/profile") {
      return Promise.resolve({
        data: { username: "", email: "user@example.com", isAdmin: false },
      });
    }
    if (url === "/orders") return Promise.resolve({ data: [] });
    if (url === "/cart") return Promise.resolve({ data: { items: [] } });
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Profile />, { authOverrides: { token: "tok" } });

  expect(await screen.findByRole("heading", { name: "Customer" })).toBeInTheDocument();
  expect(screen.getByText("C")).toBeInTheDocument();
});

test("Home and Contact remove misleading offers, fake testimonials, and 'Landline support' label", async () => {
  API.get.mockResolvedValue({ data: [] });

  const { unmount } = renderWithAppProviders(<Home />);
  expect(await screen.findByText(/Explore Our Complete Catalog/i)).toBeInTheDocument();
  expect(screen.queryByText(/10% OFF on all Candle Stands/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/Customer Testimonials/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/Subscribe to our Newsletter/i)).not.toBeInTheDocument();
  unmount();

  renderWithAppProviders(<Contact />);
  expect(screen.getByText(/Phone Support:/i)).toBeInTheDocument();
  expect(screen.queryByText(/Landline support:/i)).not.toBeInTheDocument();
});

test("Products displays recoverable error state without infinite retries when catalog request fails", async () => {
  API.get.mockRejectedValueOnce(new Error("Network failure"));

  renderWithAppProviders(<Products />, { route: "/products" });

  expect(await screen.findByText(/Unable to Load Products/i)).toBeInTheDocument();
  expect(API.get).toHaveBeenCalledTimes(1);

  API.get.mockResolvedValueOnce({
    data: [
      {
        _id: "p-ok",
        name: "Olive Rosary",
        category: "Rosaries",
        subcategory: "wood rosary",
        price: 180,
        mrp: 220,
        stock: 3,
        image: "https://example.com/olive.jpg",
        reviews: [],
      },
    ],
  });

  fireEvent.click(screen.getByRole("button", { name: /Retry Loading/i }));
  expect(await screen.findByText("Olive Rosary")).toBeInTheDocument();
});

test("Home shows 4 distinct items per showcase section and retains suitable category images while fixing only unsuitable ones", async () => {
  API.get.mockResolvedValue({ data: [] });

  renderWithAppProviders(<Home />);
  const newArrivalsSection = await screen.findByRole("region", { name: /New Arrivals/i });
  const popularSection = screen.getByRole("region", { name: /Popular Devotional Items/i });
  const categorySection = screen.getByRole("region", { name: /Shop By Category/i });

  const newTitles = within(newArrivalsSection)
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
  const popularTitles = within(popularSection)
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);

  expect(newTitles).toHaveLength(4);
  expect(popularTitles).toHaveLength(4);
  expect(new Set([...newTitles, ...popularTitles]).size).toBe(8);

  expect(within(categorySection).getByAltText("Rosaries")).toHaveAttribute("src", "/category-images/rosary.jpg");
  expect(within(categorySection).getByAltText("Statues")).toHaveAttribute("src", "/category-images/statues.webp");
  expect(within(categorySection).getByAltText("Photos")).toHaveAttribute("src", "/category-images/photo.webp");
  expect(within(categorySection).getByAltText("Cross")).toHaveAttribute("src", "/category-images/cross.jpg");
  expect(within(categorySection).getByAltText("Keychain")).toHaveAttribute("src", "/category-images/keychain.webp");

  const othersSrc = within(categorySection).getByAltText("Others").getAttribute("src") || "";
  expect(othersSrc).toContain("res.cloudinary.com");
});

test("Home picks 4 non-overlapping live products per section and skips test products", async () => {
  API.get.mockResolvedValue({
    data: [
      {
        _id: "test-1",
        name: "test product",
        category: "Others",
        price: 2,
        image: "https://example.com/test-product.jpg",
      },
      {
        _id: "others-1",
        name: "Brass Candle Stand",
        category: "Others",
        price: 900,
        image: "https://example.com/candle-stand.jpg",
      },
      {
        _id: "statue-1",
        name: "Sleeping Joseph Statue",
        category: "Statues",
        price: 350,
        image: "https://example.com/statue-1.jpg",
      },
      {
        _id: "statue-2",
        name: "Velankanni Statue 8 Inch",
        category: "Statues",
        price: 750,
        image: "https://example.com/statue-2.jpg",
      },
      {
        _id: "statue-3",
        name: "Sacred Heart Statue 12 Inch",
        category: "Statues",
        price: 1200,
        image: "https://example.com/statue-3.jpg",
      },
      {
        _id: "statue-4",
        name: "Infant Jesus Statue",
        category: "Statues",
        price: 650,
        image: "https://example.com/statue-4.jpg",
      },
      {
        _id: "rosary-1",
        name: "Pearl Bead Rosary",
        category: "Rosaries",
        price: 180,
        image: "https://example.com/rosary-1.jpg",
      },
      {
        _id: "cross-1",
        name: "Crystal Steel Cross",
        category: "Cross",
        price: 350,
        image: "https://example.com/cross-1.jpg",
      },
      {
        _id: "photo-real",
        name: "St. Antony Metallic Print Photo",
        category: "Photos",
        price: 380,
        image: "https://example.com/real-photo.jpg",
      },
      {
        _id: "keychain-1",
        name: "Metal Cross Keychain",
        category: "Keychain",
        price: 80,
        image: "https://example.com/keychain-1.jpg",
      },
    ],
  });

  renderWithAppProviders(<Home />);
  expect(await screen.findByText("Sleeping Joseph Statue")).toBeInTheDocument();
  expect(screen.queryByText("test product")).not.toBeInTheDocument();

  const newArrivalsSection = screen.getByRole("region", { name: /New Arrivals/i });
  const popularSection = screen.getByRole("region", { name: /Popular Devotional Items/i });

  const newCards = within(newArrivalsSection).getAllByRole("article");
  const popularCards = within(popularSection).getAllByRole("article");
  expect(newCards).toHaveLength(4);
  expect(popularCards).toHaveLength(4);

  const newNames = newCards.map((c) => within(c).getByRole("heading", { level: 3 }).textContent);
  const popularNames = popularCards.map((c) => within(c).getByRole("heading", { level: 3 }).textContent);
  expect(new Set([...newNames, ...popularNames]).size).toBe(8);
});

test("Home renders fewer than 4 catalog products without duplicating items", async () => {
  API.get.mockResolvedValue({
    data: [
      {
        _id: "only-1",
        name: "Crystal Steel Cross",
        category: "Cross",
        price: 350,
        image: "https://example.com/cross.jpg",
      },
      {
        _id: "only-2",
        name: "Metal Cross Keychain",
        category: "Keychain",
        price: 80,
        image: "https://example.com/keychain.jpg",
      },
    ],
  });

  renderWithAppProviders(<Home />);
  const newArrivalsSection = await screen.findByRole("region", { name: /New Arrivals/i });
  await within(newArrivalsSection).findByText("Crystal Steel Cross");

  const newCards = within(newArrivalsSection).getAllByRole("article");
  expect(newCards).toHaveLength(2);
  expect(
    new Set(newCards.map((c) => within(c).getByRole("heading", { level: 3 }).textContent)).size
  ).toBe(2);
});

test("ProductDetails shows cart-level shipping fee rule and estimated delivery ranges", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/products/p-ship") {
      return Promise.resolve({
        data: {
          _id: "p-ship",
          name: "Velankanni Brass Lamp",
          category: "Others",
          subcategory: "candle stands",
          price: 550,
          mrp: 650,
          stock: 6,
          image: "https://example.com/lamp.jpg",
          description: "Traditional brass lamp",
          reviews: [],
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  render(
    <MemoryRouter initialEntries={["/product/p-ship"]}>
      <AuthContext.Provider value={{ user: null, token: null, setCartCount: jest.fn() }}>
        <ModalProvider>
          <CatalogProvider>
            <Routes>
              <Route path="/product/:id" element={<ProductDetails />} />
            </Routes>
          </CatalogProvider>
        </ModalProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Velankanni Brass Lamp" })).toBeInTheDocument();
  expect(
    screen.getByText(/₹50 shipping charge applies to orders below ₹1,000\. Free shipping on orders of ₹1,000 and above\./i)
  ).toBeInTheDocument();
  expect(screen.getByText(/Within 1,000 km: 5–10 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/1,000 km and above: 10–12 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/Final delivery estimate is verified at checkout using your delivery PIN code\./i)).toBeInTheDocument();
});

test("ProductDetails calculates PIN delivery estimate from backend, caches repeated lookups, and handles unavailable API", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/products/p-pin") {
      return Promise.resolve({
        data: {
          _id: "p-pin",
          name: "Velankanni Brass Cross",
          category: "Cross",
          price: 499,
          stock: 4,
          image: "https://example.com/cross.jpg",
          description: "Handcrafted cross",
          reviews: [],
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  let deliveryPostCount = 0;
  API.post.mockImplementation((url, body) => {
    if (url === "/orders/delivery-estimate") {
      deliveryPostCount += 1;
      if (body.pincode === "600001") {
        return Promise.resolve({
          data: { available: true, status: "calculated", pincode: "600001", distanceKm: 340, label: "5–10 days" },
        });
      }
      if (body.pincode === "110001") {
        return Promise.resolve({
          data: { available: true, status: "calculated", pincode: "110001", distanceKm: 2350, label: "10–12 days" },
        });
      }
      return Promise.resolve({
        data: { available: false, status: "unavailable", message: "Delivery estimate is temporarily unavailable right now." },
      });
    }
    return Promise.resolve({ data: {} });
  });

  render(
    <MemoryRouter initialEntries={["/product/p-pin"]}>
      <AuthContext.Provider value={{ user: null, token: null, setCartCount: jest.fn() }}>
        <ModalProvider>
          <CatalogProvider>
            <Routes>
              <Route path="/product/:id" element={<ProductDetails />} />
            </Routes>
          </CatalogProvider>
        </ModalProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Velankanni Brass Cross" })).toBeInTheDocument();
  const pinInput = screen.getByLabelText(/Enter 6-digit delivery PIN code/i);
  const checkBtn = screen.getByRole("button", { name: /Check/i });

  // < 1000 km -> 5–10 days
  fireEvent.change(pinInput, { target: { value: "600001" } });
  fireEvent.click(checkBtn);
  const nearResult = await screen.findByText(/340 km from Velankanni/i);
  expect(nearResult).toHaveTextContent(/Estimated delivery to 600001: 5–10 days/i);
  expect(deliveryPostCount).toBe(1);

  // Repeat same PIN hits local cache (no duplicate API call)
  fireEvent.click(checkBtn);
  expect(deliveryPostCount).toBe(1);

  // >= 1000 km -> 10–12 days
  fireEvent.change(pinInput, { target: { value: "110001" } });
  fireEvent.click(checkBtn);
  const farResult = await screen.findByText(/2350 km from Velankanni/i);
  expect(farResult).toHaveTextContent(/Estimated delivery to 110001: 10–12 days/i);

  // Unavailable provider response shows honest unavailable message without crashing
  fireEvent.change(pinInput, { target: { value: "500001" } });
  fireEvent.click(checkBtn);
  expect(await screen.findByText(/temporarily unavailable/i)).toBeInTheDocument();
});

test("Cart recalculates shipping from ₹50 to Free at ₹1,000 and shows delivery estimate before payment", async () => {
  sessionStorage.setItem("token", "tok");
  API.get.mockImplementation((url) => {
    if (url === "/cart") {
      return Promise.resolve({
        data: {
          items: [
            {
              _id: "c999",
              productId: { _id: "p1", stock: 5, price: 500 },
              name: "Cross Frame",
              price: 500,
              quantity: 1,
              image: "https://example.com/cross.jpg",
            },
          ],
        },
      });
    }
    if (url === "/users/profile") {
      return Promise.resolve({
        data: { username: "Devotee", mobile: "9876543210", address: "12 Church Street, Chennai, TN 600001" },
      });
    }
    return Promise.resolve({ data: [] });
  });
  API.put.mockResolvedValue({ data: { message: "Quantity updated" } });
  API.post.mockImplementation((url) => {
    if (url === "/orders/delivery-estimate") {
      return Promise.resolve({
        data: {
          available: true,
          status: "calculated",
          distanceKm: 350,
          label: "5–10 days",
        },
      });
    }
    return Promise.resolve({ data: {} });
  });

  renderWithAppProviders(<Cart />, { authOverrides: { token: "tok" } });
  expect(await screen.findByText("Cross Frame")).toBeInTheDocument();

  // At ₹500 subtotal: ₹50 shipping -> ₹550 total
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Subtotal: ₹500")).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Shipping: ₹50")).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Total: ₹550")).toBeInTheDocument();

  // Increase quantity to 2 (₹1,000 subtotal): Shipping becomes Free (₹0) -> Total ₹1,000
  fireEvent.click(screen.getByRole("button", { name: /Increase quantity of Cross Frame/i }));
  expect(await screen.findByText((_c, n) => n?.tagName === "P" && n.textContent === "Subtotal: ₹1000")).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Shipping: Free (₹0)")).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Total: ₹1000")).toBeInTheDocument();

  // Open checkout confirmation modal -> delivery estimate & price breakdown visible before paying (and reuses cached estimate)
  fireEvent.click(screen.getByRole("button", { name: /Proceed to Checkout/i }));
  const confirmDialog = await screen.findByRole("dialog");
  expect(await within(confirmDialog).findByText(/5–10 days/i)).toBeInTheDocument();
  expect(within(confirmDialog).getByText(/PIN Code:/i)).toBeInTheDocument();
  expect(within(confirmDialog).getByText(/Total Payable:/i)).toHaveTextContent("₹1000");
});

test("Orders and AdminOrders display subtotal, shipping charge, total, and persisted delivery estimate", async () => {
  sessionStorage.setItem("token", "tok");
  const sampleOrder = {
    _id: "6b10e7885ebf097d012c91aa",
    status: "Pending",
    subtotal: 999,
    shippingCharge: 50,
    totalAmount: 1049,
    customerName: "Anand",
    mobile: "9876543210",
    address: "MG Road, Bengaluru 560001",
    pincode: "560001",
    deliveryEstimate: { status: "calculated", label: "5–10 days", distanceKm: 410 },
    items: [
      { _id: "oi1", productId: "p1", name: "Bronze Bell", price: 999, quantity: 1, image: "https://example.com/b.jpg" },
    ],
    createdAt: "2026-12-07T08:00:00.000Z",
  };

  API.get.mockImplementation((url) => {
    if (url === "/orders" || url === "/orders/all") {
      return Promise.resolve({ data: [sampleOrder] });
    }
    return Promise.resolve({ data: [] });
  });

  const { unmount } = renderWithAppProviders(<Orders />, { authOverrides: { token: "tok" } });
  expect(await screen.findByText(/Subtotal:/i)).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Subtotal: ₹999")).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Shipping: ₹50")).toBeInTheDocument();
  expect(screen.getByText((_c, n) => n?.tagName === "P" && n.textContent === "Total Amount: ₹1049")).toBeInTheDocument();
  expect(screen.getByText(/5–10 days \(410 km from Velankanni\)/i)).toBeInTheDocument();
  unmount();

  renderWithAppProviders(<AdminOrders />, {
    authOverrides: { token: "tok", user: { isAdmin: true } },
  });
  expect(await screen.findByText("₹1049")).toBeInTheDocument();
  expect(screen.getByText(/Subtotal: ₹999/i)).toBeInTheDocument();
  expect(screen.getByText(/Shipping: ₹50/i)).toBeInTheDocument();
  expect(screen.getByText(/PIN: 560001/i)).toBeInTheDocument();
  expect(screen.getByText(/Est\. Delivery: 5–10 days/i)).toBeInTheDocument();
});

test("Redesigned homepage hero and core branded surfaces display finalized logo and controls", async () => {
  API.get.mockResolvedValue({ data: [] });

  const { unmount } = renderWithAppProviders(<Home />);
  expect(
    await screen.findByRole("img", { name: /Sri Gayathri Religious.*official crest/i })
  ).toBeInTheDocument();
  expect(screen.getByText("01 / 06")).toBeInTheDocument();
  expect(screen.getByText("Save ₹1,000")).toBeInTheDocument();
  expect(screen.queryByText(/NaN/i)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /View Product/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Browse Catalog/i })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next featured item" }));
  expect(screen.getByText("02 / 06")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Previous featured item" }));
  expect(screen.getByText("01 / 06")).toBeInTheDocument();
  unmount();

  const { unmount: unmountFooter } = renderWithAppProviders(<Footer />);
  expect(
    screen.getByRole("img", { name: /Sri Gayathri Religious.*official logo/i })
  ).toBeInTheDocument();
  unmountFooter();

  const { unmount: unmountLogin } = renderWithAppProviders(<Login />);
  expect(
    screen.getByRole("img", { name: /Sri Gayathri Religious.*official logo/i })
  ).toBeInTheDocument();
  unmountLogin();

  renderWithAppProviders(<About />);
  expect(
    screen.getByRole("img", { name: /Sri Gayathri Religious.*official logo/i })
  ).toBeInTheDocument();
});
