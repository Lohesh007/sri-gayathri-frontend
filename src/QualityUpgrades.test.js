import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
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
import Admin from "./pages/Admin";
import { FALLBACK_IMAGE } from "./utils/productHelpers";
import { HERO_IMAGE_STANDARD } from "./utils/homepageDefaults";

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

test("ProductDetails shows cart-level shipping fee rule and 5 offline delivery zone timeframes", async () => {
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
  expect(screen.getByText(/Nagapattinam & nearby districts: 3–5 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/Rest of Tamil Nadu: 5–7 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/Nearby states: 6–8 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/Other Indian states: 8–12 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/Remote locations: 11–15 days\./i)).toBeInTheDocument();
  expect(screen.getByText(/Delivery timeframes are estimates only, not guaranteed delivery dates\./i)).toBeInTheDocument();
});

test("ProductDetails calculates PIN delivery zones from backend, caches lookups, and supports State/District fallback on unknown PIN", async () => {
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
    if (url === "/orders/delivery-zones") {
      return Promise.resolve({ data: {} });
    }
    return Promise.resolve({ data: [] });
  });

  let deliveryPostCount = 0;
  API.post.mockImplementation((url, body) => {
    if (url === "/orders/delivery-estimate") {
      deliveryPostCount += 1;
      if (body.pincode === "600001") {
        return Promise.resolve({
          data: {
            available: true,
            status: "calculated",
            pincode: "600001",
            district: "CHENNAI",
            state: "TAMIL NADU",
            zone: "tamil_nadu",
            zoneName: "Rest of Tamil Nadu",
            label: "5–7 days",
          },
        });
      }
      if (body.pincode === "110001") {
        return Promise.resolve({
          data: {
            available: true,
            status: "calculated",
            pincode: "110001",
            district: "NEW DELHI",
            state: "DELHI",
            zone: "other_states",
            zoneName: "Other Indian States",
            label: "8–12 days",
          },
        });
      }
      if (body.state === "KERALA") {
        return Promise.resolve({
          data: {
            available: true,
            status: "calculated",
            district: body.district || null,
            state: "KERALA",
            zone: "nearby_states",
            zoneName: "Nearby States",
            label: "6–8 days",
          },
        });
      }
      return Promise.resolve({
        data: {
          available: false,
          status: "unavailable",
          canSelectLocationFallback: true,
          message: "PIN code 999999 was not found in our offline postal dataset.",
        },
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
  const checkBtn = screen.getByRole("button", { name: /^Check$/i });

  // Tamil Nadu PIN -> 5–7 days + District/State + Zone
  fireEvent.change(pinInput, { target: { value: "600001" } });
  fireEvent.click(checkBtn);
  const tnResult = await screen.findByText(/Chennai, Tamil Nadu/i);
  expect(tnResult).toHaveTextContent(/Estimated delivery to 600001 \(Chennai, Tamil Nadu\): 5–7 days · Rest of Tamil Nadu/i);
  expect(deliveryPostCount).toBe(1);

  // Repeat same PIN hits local cache (no duplicate API call)
  fireEvent.click(checkBtn);
  expect(deliveryPostCount).toBe(1);

  // Delhi PIN -> 8–12 days
  fireEvent.change(pinInput, { target: { value: "110001" } });
  fireEvent.click(checkBtn);
  const delhiResult = await screen.findByText(/New Delhi, Delhi/i);
  expect(delhiResult).toHaveTextContent(/Estimated delivery to 110001 \(New Delhi, Delhi\): 8–12 days/i);

  // Unknown PIN prompts State/District fallback without guessing
  fireEvent.change(pinInput, { target: { value: "999999" } });
  fireEvent.click(checkBtn);
  expect(await screen.findByText(/was not found in our offline postal dataset/i)).toBeInTheDocument();

  const stateSelect = await screen.findByLabelText(/Select delivery state/i);
  fireEvent.change(stateSelect, { target: { value: "KERALA" } });
  const districtSelect = await screen.findByLabelText(/Select delivery district/i);
  fireEvent.change(districtSelect, { target: { value: "ERNAKULAM" } });
  fireEvent.click(screen.getByRole("button", { name: /Check State/i }));

  const keralaResult = await screen.findByText(/· Nearby States/i);
  expect(keralaResult).toHaveTextContent(/Estimated delivery to Ernakulam, Kerala: 6–8 days · Nearby States/i);

  // Switching state across India (Kerala -> Maharashtra -> Assam -> Tamil Nadu) dynamically updates & clears districts
  fireEvent.change(stateSelect, { target: { value: "MAHARASHTRA" } });
  const mahDistrictSelect = screen.getByLabelText(/Select delivery district/i);
  expect(mahDistrictSelect.value).toBe("");
  expect(within(mahDistrictSelect).getByRole("option", { name: "Mumbai" })).toBeInTheDocument();
  fireEvent.change(mahDistrictSelect, { target: { value: "MUMBAI" } });
  expect(mahDistrictSelect.value).toBe("MUMBAI");

  // Changing to Assam clears previous Mumbai selection and shows Kamrup Metro (never Mumbai or Ernakulam)
  fireEvent.change(stateSelect, { target: { value: "ASSAM" } });
  const assamDistrictSelect = screen.getByLabelText(/Select delivery district/i);
  expect(assamDistrictSelect.value).toBe("");
  expect(within(assamDistrictSelect).getByRole("option", { name: "Kamrup Metro" })).toBeInTheDocument();
  expect(within(assamDistrictSelect).queryByRole("option", { name: "Mumbai" })).not.toBeInTheDocument();

  fireEvent.change(stateSelect, { target: { value: "TAMIL NADU" } });
  const tnDistrictSelect = screen.getByLabelText(/Select delivery district/i);
  expect(tnDistrictSelect.value).toBe("");
  expect(within(tnDistrictSelect).queryByRole("option", { name: "Ernakulam" })).not.toBeInTheDocument();
  expect(within(tnDistrictSelect).getByRole("option", { name: "Nagapattinam" })).toBeInTheDocument();

  // Backend 400 validation error (e.g. INVALID_DISTRICT) displays clearly with role="alert"
  API.post.mockRejectedValueOnce({
    response: {
      status: 400,
      data: {
        available: false,
        reason: "INVALID_DISTRICT",
        message: "Selected district does not belong to TAMIL NADU.",
      },
    },
  });
  fireEvent.change(tnDistrictSelect, { target: { value: "CHENNAI" } });
  fireEvent.click(screen.getByRole("button", { name: /Check State/i }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Selected district does not belong to TAMIL NADU/i);
});

test("all 36 Indian States and UTs provide dynamic districts offline and validateFallbackLocation blocks mismatches", () => {
  const {
    INDIAN_STATES,
    getDistrictOptionsForState,
    validateFallbackLocation,
  } = require("./utils/deliveryZones");
  expect(INDIAN_STATES.length).toBe(36);
  for (const state of INDIAN_STATES) {
    expect(getDistrictOptionsForState(state).length).toBeGreaterThan(0);
  }
  expect(getDistrictOptionsForState("MAHARASHTRA")).toContain("MUMBAI");
  expect(getDistrictOptionsForState("ASSAM")).toContain("KAMRUP METRO");
  expect(getDistrictOptionsForState("KARNATAKA")).toContain("BENGALURU URBAN");
  expect(getDistrictOptionsForState("LADAKH")).toContain("LEH LADAKH");
  expect(getDistrictOptionsForState("LAKSHADWEEP")).toContain("LAKSHADWEEP DISTRICT");

  expect(validateFallbackLocation({ state: "", district: "CHENNAI" }).valid).toBe(false);
  expect(validateFallbackLocation({ state: "MAHARASHTRA", district: "NAGAPATTINAM" }).valid).toBe(false);
  expect(validateFallbackLocation({ state: "KARNATAKA", district: "MUMBAI" }).valid).toBe(false);
  expect(validateFallbackLocation({ state: "MAHARASHTRA", district: "MUMBAI" }).valid).toBe(true);
});

test("Cart recalculates shipping from ₹50 to Free at ₹1,000 and shows zone delivery estimate before payment", async () => {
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
          district: "CHENNAI",
          state: "TAMIL NADU",
          zone: "tamil_nadu",
          zoneName: "Rest of Tamil Nadu",
          label: "5–7 days",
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

  // Open checkout confirmation modal -> delivery zone estimate & disclaimer visible before paying
  fireEvent.click(screen.getByRole("button", { name: /Proceed to Checkout/i }));
  const confirmDialog = await screen.findByRole("dialog");
  expect(await within(confirmDialog).findByText(/5–7 days \(Chennai, Tamil Nadu · Rest of Tamil Nadu\)/i)).toBeInTheDocument();
  expect(within(confirmDialog).getByText(/estimates only, not guaranteed delivery dates/i)).toBeInTheDocument();
  expect(within(confirmDialog).getByText(/PIN Code:/i)).toBeInTheDocument();
  expect(within(confirmDialog).getByText(/Total Payable:/i)).toHaveTextContent("₹1000");
});

test("Cart supports all-India State/District fallback and allows checkout even when delivery estimate is unavailable", async () => {
  sessionStorage.setItem("token", "tok");
  process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_test_mock";
  window.Razorpay = jest.fn(() => ({ open: jest.fn() }));

  API.get.mockImplementation((url) => {
    if (url === "/cart") {
      return Promise.resolve({
        data: {
          items: [
            {
              _id: "c-nopin",
              productId: { _id: "p1", stock: 5, price: 650 },
              name: "Holy Statue",
              price: 650,
              quantity: 1,
              image: "https://example.com/statue.jpg",
            },
          ],
        },
      });
    }
    if (url === "/users/profile") {
      return Promise.resolve({
        data: { username: "Devotee", mobile: "9876543210", address: "MG Road, Mumbai" },
      });
    }
    return Promise.resolve({ data: [] });
  });
  API.post.mockImplementation((url, body) => {
    if (url === "/orders/delivery-estimate" && body.state === "MAHARASHTRA" && body.district === "MUMBAI") {
      return Promise.resolve({
        data: {
          available: true,
          status: "calculated",
          district: "MUMBAI",
          state: "MAHARASHTRA",
          zone: "other_states",
          zoneName: "Other Indian States",
          label: "8–12 days",
        },
      });
    }
    if (url === "/payment/create-order") {
      return Promise.resolve({ data: { orderId: "order_mock_123", amount: 700 } });
    }
    return Promise.resolve({
      data: {
        available: false,
        status: "unavailable",
        message: "Delivery estimate unavailable for this location. You may still continue checkout without an estimate.",
      },
    });
  });

  renderWithAppProviders(<Cart />, { authOverrides: { token: "tok" } });
  expect(await screen.findByText("Holy Statue")).toBeInTheDocument();

  // Open checkout modal without PIN -> shows Delivery estimate unavailable + 36-state/district dropdowns
  fireEvent.click(screen.getByRole("button", { name: /Proceed to Checkout/i }));
  const confirmDialog = await screen.findByRole("dialog");
  expect(within(confirmDialog).getByText(/Delivery estimate unavailable/i)).toBeInTheDocument();

  // Unavailable estimate does NOT block checkout/payment
  fireEvent.click(within(confirmDialog).getByRole("button", { name: /Confirm & Pay/i }));
  const payConfirmBtn = await screen.findByRole("button", { name: /Yes, Pay Now/i });
  fireEvent.click(payConfirmBtn);
  await waitFor(() =>
    expect(API.post).toHaveBeenCalledWith(
      "/payment/create-order",
      expect.objectContaining({ expectedSubtotal: 650, expectedShippingCharge: 50, expectedTotalAmount: 700 }),
      expect.any(Object)
    )
  );

  // Also verify selecting any Indian State & District (Maharashtra -> Mumbai) updates estimate & clears when switched
  const stateSelect = within(confirmDialog).getByLabelText(/Select delivery state/i);
  fireEvent.change(stateSelect, { target: { value: "MAHARASHTRA" } });
  const districtSelect = await within(confirmDialog).findByLabelText(/Select delivery district/i);
  fireEvent.change(districtSelect, { target: { value: "MUMBAI" } });

  expect(await within(confirmDialog).findByText(/8–12 days \(Mumbai, Maharashtra · Other Indian States\)/i)).toBeInTheDocument();

  fireEvent.change(stateSelect, { target: { value: "ASSAM" } });
  const assamDistrictSelect = within(confirmDialog).getByLabelText(/Select delivery district/i);
  expect(assamDistrictSelect.value).toBe("");
  expect(within(assamDistrictSelect).getByRole("option", { name: "Kamrup Metro" })).toBeInTheDocument();
  delete window.Razorpay;
});

test("Orders and AdminOrders display subtotal, shipping charge, total, and persisted zone delivery estimate", async () => {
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
    deliveryEstimate: {
      status: "calculated",
      label: "6–8 days",
      zone: "nearby_states",
      zoneName: "Nearby States",
      district: "BENGALURU URBAN",
      state: "KARNATAKA",
    },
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
  expect(screen.getByText(/6–8 days \(Bengaluru Urban, Karnataka · Nearby States\)/i)).toBeInTheDocument();
  expect(screen.getByText(/\(Estimate only, not guaranteed\)/i)).toBeInTheDocument();
  unmount();

  renderWithAppProviders(<AdminOrders />, {
    authOverrides: { token: "tok", user: { isAdmin: true } },
  });
  expect(await screen.findByText("₹1049")).toBeInTheDocument();
  expect(screen.getByText(/Subtotal: ₹999/i)).toBeInTheDocument();
  expect(screen.getByText(/Shipping: ₹50/i)).toBeInTheDocument();
  expect(screen.getByText(/PIN: 560001/i)).toBeInTheDocument();
  expect(screen.getByText(/Est\. Delivery: 6–8 days \(Bengaluru Urban, Karnataka · Nearby States\)/i)).toBeInTheDocument();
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

test("Home applies backend homepage configuration for hero mode, carousel toggle, and category ordering/visibility", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/homepage") {
      return Promise.resolve({
        data: {
          settings: { heroMode: "popular", carouselEnabled: false },
          resolved: {
            heroMode: "popular",
            heroLabel: "Popular Product",
            carouselEnabled: false,
            slideCount: 3,
            heroSlides: [
              {
                _id: "prod_pop_1",
                name: "Hand Rosary Beads",
                category: "Rosaries",
                subcategory: "chain rosary",
                price: 150,
                mrp: 200,
                image: "https://example.com/rosary.jpg",
                description: "A symbol of faith and prayer handcrafted in Velankanni.",
              },
            ],
            categories: [
              { category: "Cross", visible: true, order: 0 },
              { category: "Rosaries", visible: true, order: 1 },
            ],
            popularityMeta: { hasReliableSalesData: true, eligibleOrderCount: 4, fallbackUsed: false },
          },
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Home />);

  expect(await screen.findByText("Popular Product")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Hand Rosary Beads" })).toBeInTheDocument();
  expect(screen.getByText(/symbol of faith/i)).toBeInTheDocument();
  expect(screen.getByText("Save ₹50")).toBeInTheDocument();
  // Carousel controls hidden when carouselEnabled is false
  expect(screen.queryByRole("button", { name: "Next featured item" })).not.toBeInTheDocument();

  // Only visible categories rendered in configured order cleanly
  const catHeadingLinks = screen.getAllByRole("link").filter((el) =>
    (el.getAttribute("href") || "").startsWith("/products?category=")
  );
  expect(catHeadingLinks.map((a) => a.getAttribute("href"))).toEqual([
    "/products?category=Cross",
    "/products?category=Rosaries",
  ]);
  expect(screen.queryByRole("heading", { name: "Statues" })).not.toBeInTheDocument();
});

test("Admin Homepage Management supports mode selection, product search/pick, category ordering, preview, publish, and defaults reset", async () => {
  sessionStorage.setItem("token", "admin-tok");
  const mockCats = [
    { category: "Rosaries", visible: true, order: 0 },
    { category: "Statues", visible: true, order: 1 },
    { category: "Photos", visible: true, order: 2 },
    { category: "Cross", visible: true, order: 3 },
    { category: "Keychain", visible: true, order: 4 },
    { category: "Others", visible: true, order: 5 },
    { category: "Lights", visible: false, order: 6 },
    { category: "Bangles", visible: false, order: 7 },
    { category: "Chains", visible: false, order: 8 },
  ];
  const pOne = {
    _id: "p_one_1",
    name: "Velankanni Rosary",
    category: "Rosaries",
    subcategory: "wood rosary",
    price: 180,
    mrp: 240,
    stock: 15,
    image: "https://example.com/r.jpg",
    description: "Wood bead rosary",
  };
  const pTwo = {
    _id: "p_two_2",
    name: "Holy Cross",
    category: "Cross",
    subcategory: "steel cross",
    price: 320,
    mrp: 400,
    stock: 8,
    image: "https://example.com/c.jpg",
    description: "Steel altar cross",
  };

  API.get.mockImplementation((url) => {
    if (url === "/homepage/admin") {
      return Promise.resolve({
        data: {
          settings: {
            heroMode: "featured",
            featuredProductId: pOne._id,
            heroLabel: "Featured Product",
            carouselEnabled: true,
            slideCount: 4,
            categories: mockCats,
          },
          resolved: {
            heroMode: "featured",
            heroLabel: "Featured Product",
            carouselEnabled: true,
            heroSlides: [pOne, pTwo],
            categories: mockCats.filter((c) => c.visible),
            popularityMeta: { hasReliableSalesData: false, message: "No eligible non-cancelled order sales data yet." },
          },
          products: [pOne, pTwo],
        },
      });
    }
    if (url === "/categories") {
      return Promise.resolve({ data: { Rosaries: [], Statues: [], Photos: [], Cross: [], Keychain: [], Others: [], Lights: [], Bangles: [], Chains: [] } });
    }
    return Promise.resolve({ data: [pOne, pTwo] });
  });

  API.post.mockImplementation((url, body) => {
    if (url === "/homepage/admin/preview") {
      return Promise.resolve({
        data: {
          resolved: {
            heroMode: body.heroMode,
            heroLabel: body.heroLabel,
            carouselEnabled: body.carouselEnabled,
            heroSlides: [pTwo],
            categories: (body.categories || mockCats).filter((c) => c.visible),
            popularityMeta: { hasReliableSalesData: false, message: "No eligible non-cancelled order sales data yet." },
          },
        },
      });
    }
    if (url === "/homepage/admin/reset") {
      return Promise.resolve({
        data: {
          message: "Homepage settings restored to defaults.",
          settings: {
            heroMode: "featured",
            featuredProductId: null,
            heroLabel: "Featured Product",
            carouselEnabled: true,
            slideCount: 6,
            categories: mockCats,
          },
          resolved: {
            heroMode: "featured",
            heroLabel: "Featured Product",
            carouselEnabled: true,
            heroSlides: [pOne],
            categories: mockCats.filter((c) => c.visible),
          },
        },
      });
    }
    return Promise.resolve({ data: {} });
  });

  API.put.mockImplementation((url, body) => {
    if (url === "/homepage/admin") {
      return Promise.resolve({
        data: {
          message: "Homepage settings saved and published.",
          settings: { ...body, updatedAt: "2026-12-09T06:00:00Z" },
          resolved: {
            heroMode: body.heroMode,
            heroLabel: body.heroLabel,
            carouselEnabled: body.carouselEnabled,
            heroSlides: [pTwo],
            categories: (body.categories || mockCats).filter((c) => c.visible),
          },
        },
      });
    }
    return Promise.resolve({ data: {} });
  });

  renderWithAppProviders(<Admin />, {
    authOverrides: { token: "admin-tok", user: { isAdmin: true, username: "Admin" } },
  });

  const hmTab = await screen.findByRole("tab", { name: "Homepage Management" });
  fireEvent.click(hmTab);

  expect(await screen.findByRole("heading", { name: "Homepage Management" })).toBeInTheDocument();

  // Search and pick second product
  const searchBox = screen.getByPlaceholderText(/Search active products/i);
  fireEvent.change(searchBox, { target: { value: "Holy Cross" } });
  const crossOption = screen.getByRole("option", { name: /Holy Cross/i });
  fireEvent.click(crossOption);

  // Move Statues up, toggle Statues visibility off, click Preview Changes
  fireEvent.click(screen.getByRole("button", { name: "Move Statues up" }));
  fireEvent.click(screen.getByLabelText("Show Statues on homepage"));
  fireEvent.click(screen.getByRole("button", { name: /Preview Changes/i }));

  expect(await screen.findByText(/Visible Categories \(5\)/i)).toBeInTheDocument();
  expect(API.post).toHaveBeenCalledWith(
    "/homepage/admin/preview",
    expect.objectContaining({
      heroMode: "featured",
      featuredProductId: "p_two_2",
    })
  );

  // Save & Publish
  fireEvent.click(screen.getByRole("button", { name: /Save & Publish/i }));
  expect(await screen.findByText(/Homepage settings saved and published/i)).toBeInTheDocument();
  expect(API.put).toHaveBeenCalledWith(
    "/homepage/admin",
    expect.objectContaining({
      featuredProductId: "p_two_2",
      categories: expect.arrayContaining([
        expect.objectContaining({ category: "Statues", visible: false, order: 0 }),
      ]),
    })
  );

  // Close modal and trigger Restore Defaults
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  fireEvent.click(screen.getByRole("button", { name: /Restore Defaults/i }));
  const resetDialog = await screen.findByRole("dialog");
  fireEvent.click(within(resetDialog).getByRole("button", { name: "Restore Defaults" }));
  expect(await screen.findByText(/Homepage settings restored to defaults/i)).toBeInTheDocument();
});

test("Public HTML, manifest, and robots.txt declare stable Sri Gayathri favicon assets for browsers and search", () => {
  const fs = require("fs");
  const path = require("path");
  const pubDir = path.join(process.cwd(), "public");
  const indexHtml = fs.readFileSync(path.join(pubDir, "index.html"), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(pubDir, "manifest.json"), "utf8"));
  const robotsTxt = fs.readFileSync(path.join(pubDir, "robots.txt"), "utf8");

  expect(indexHtml).toMatch(/rel="canonical" href="https:\/\/www\.srigayathrireligious\.com\/"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/favicon-48x48\.png"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/favicon-96x96\.png"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/favicon\.png"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/favicon-32x32\.png"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/favicon\.ico"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/apple-touch-icon\.png"/);
  expect(indexHtml).toMatch(/href="%PUBLIC_URL%\/manifest\.json"/);
  expect(indexHtml).not.toMatch(/\?v=sgr/);

  expect(fs.existsSync(path.join(pubDir, "favicon.ico"))).toBe(true);
  expect(fs.existsSync(path.join(pubDir, "favicon.png"))).toBe(true);
  expect(fs.existsSync(path.join(pubDir, "favicon-48x48.png"))).toBe(true);
  expect(fs.existsSync(path.join(pubDir, "favicon-96x96.png"))).toBe(true);
  expect(fs.existsSync(path.join(pubDir, "favicon-32x32.png"))).toBe(true);
  expect(fs.existsSync(path.join(pubDir, "favicon-16x16.png"))).toBe(true);
  expect(fs.existsSync(path.join(pubDir, "apple-touch-icon.png"))).toBe(true);

  const iconSrcs = manifest.icons.map((i) => i.src);
  expect(iconSrcs).toContain("favicon-48x48.png");
  expect(iconSrcs).toContain("favicon-96x96.png");
  expect(iconSrcs).toContain("favicon.png");
  expect(robotsTxt).toMatch(/Googlebot-Image/);
  expect(robotsTxt).not.toMatch(/Disallow:\s*\//);
});

test("Homepage Hero displays approved Sri Gayathri Religious & Fancy identity and removes outdated slogans", async () => {
  API.get.mockResolvedValue({ data: [] });
  renderWithAppProviders(<Home />);

  expect(await screen.findByText("Sri Gayathri Religious & Fancy")).toBeInTheDocument();
  expect(screen.getByText("Velankanni")).toBeInTheDocument();
  expect(screen.queryByText(/Est\. Velankanni/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/Traditional Catholic Devotional Store/i)).not.toBeInTheDocument();
});

test("ProductDetails removes unwanted craftsmanship badge/logo and hides test products from Similar Products", async () => {
  const realProd = {
    _id: "real_cross_1",
    name: "Holy Communion(medium size)",
    category: "Cross",
    subcategory: "steel cross",
    price: 150,
    mrp: 280,
    stock: 20,
    image: "https://example.com/cross1.jpg",
    description: "Metal communion stand.",
    reviews: [],
  };
  const testProd = {
    _id: "test_prod_1",
    name: "test product",
    category: "Cross",
    price: 2,
    mrp: 10,
    stock: 5,
    image: "https://example.com/test.jpg",
  };
  const relatedRealProd = {
    _id: "real_cross_2",
    name: "Silver Altar Cross",
    category: "Cross",
    price: 220,
    mrp: 300,
    stock: 8,
    image: "https://example.com/cross2.jpg",
  };

  API.get.mockImplementation((url) => {
    if (url.startsWith("/products/")) {
      return Promise.resolve({ data: realProd });
    }
    if (url === "/products") {
      return Promise.resolve({ data: [realProd, testProd, relatedRealProd] });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<ProductDetails />, { route: "/product/real_cross_1" });

  expect(await screen.findByRole("heading", { name: "Holy Communion(medium size)" })).toBeInTheDocument();
  expect(screen.queryByText(/Authentic Catholic Craftsmanship/i)).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Silver Altar Cross" })).toBeInTheDocument();
  expect(screen.queryByText("test product")).not.toBeInTheDocument();
});

test("Products catalog hides test products cleanly and shows clear empty-category notice", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/products") {
      return Promise.resolve({
        data: [
          {
            _id: "t1",
            name: "test product",
            category: "Others",
            price: 2,
            mrp: 10,
            stock: 5,
            image: "https://example.com/t.jpg",
          },
          {
            _id: "p1",
            name: "Velankanni Rosary Beads",
            category: "Rosaries",
            subcategory: "chain rosary",
            price: 150,
            mrp: 200,
            stock: 10,
            image: "https://example.com/r.jpg",
          },
        ],
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Products />, { route: "/products?category=Lights" });
  expect(await screen.findByText("No products are currently available in this category.")).toBeInTheDocument();
  expect(screen.queryByText("test product")).not.toBeInTheDocument();
});

test("Home strictly renders manually curated New Arrivals and Popular Products in admin-selected order", async () => {
  const manualNew = {
    _id: "na_manual_1",
    name: "Manual New Chalice",
    category: "Others",
    price: 640,
    mrp: 750,
    image: "https://example.com/chalice.jpg",
  };
  const manualPop = {
    _id: "pop_manual_1",
    name: "Manual Popular Rosary",
    category: "Rosaries",
    price: 220,
    mrp: 280,
    image: "https://example.com/manual-rosary.jpg",
  };

  API.get.mockImplementation((url) => {
    if (url === "/homepage") {
      return Promise.resolve({
        data: {
          settings: {
            heroMode: "featured",
            newArrivalsMode: "manual",
            popularMode: "manual",
          },
          resolved: {
            heroMode: "featured",
            heroLabel: "Featured Product",
            carouselEnabled: false,
            heroSlides: [manualNew],
            categories: [{ category: "Rosaries", visible: true, order: 0 }],
            newArrivalsMode: "manual",
            newArrivalsProducts: [manualNew],
            popularMode: "manual",
            popularProducts: [manualPop],
          },
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Home />);

  const newSection = await screen.findByLabelText("New Arrivals");
  expect(within(newSection).getByRole("heading", { name: "Manual New Chalice" })).toBeInTheDocument();
  expect(within(newSection).getAllByRole("article")).toHaveLength(1);

  const popSection = screen.getByLabelText("Popular Devotional Items");
  expect(within(popSection).getByRole("heading", { name: "Manual Popular Rosary" })).toBeInTheDocument();
  expect(within(popSection).getAllByRole("article")).toHaveLength(1);
});

test("Admin Homepage Management curates, reorders, removes, and saves manual New Arrivals and Popular Products", async () => {
  sessionStorage.setItem("token", "admin-tok-2");
  const mockCats = [
    { category: "Rosaries", visible: true, order: 0 },
    { category: "Statues", visible: true, order: 1 },
    { category: "Photos", visible: true, order: 2 },
    { category: "Cross", visible: true, order: 3 },
    { category: "Keychain", visible: true, order: 4 },
    { category: "Others", visible: true, order: 5 },
  ];
  const pA = {
    _id: "cur_a",
    name: "Crystal Bead Rosary",
    category: "Rosaries",
    subcategory: "chain rosary",
    price: 210,
    mrp: 250,
    stock: 10,
    image: "https://example.com/a.jpg",
  };
  const pB = {
    _id: "cur_b",
    name: "Olive Cross Stand",
    category: "Cross",
    subcategory: "steel cross",
    price: 390,
    mrp: 450,
    stock: 6,
    image: "https://example.com/b.jpg",
  };
  const pC = {
    _id: "cur_c",
    name: "Velankanni Shrine Statue",
    category: "Statues",
    subcategory: "fibre statues",
    price: 1200,
    mrp: 1500,
    stock: 4,
    image: "https://example.com/c.jpg",
  };

  API.get.mockImplementation((url) => {
    if (url === "/homepage/admin") {
      return Promise.resolve({
        data: {
          settings: {
            heroMode: "featured",
            featuredProductId: pA._id,
            heroLabel: "Featured Product",
            carouselEnabled: true,
            slideCount: 4,
            categories: mockCats,
            newArrivalsMode: "auto",
            newArrivalsProductIds: [],
            newArrivalsCount: 4,
            popularMode: "auto",
            popularProductIds: [],
            popularCount: 4,
          },
          resolved: {
            heroMode: "featured",
            heroLabel: "Featured Product",
            carouselEnabled: true,
            heroSlides: [pA],
            categories: mockCats,
            newArrivalsMode: "auto",
            newArrivalsProducts: [pC, pB],
            newArrivalsMeta: { mode: "auto", message: "Sorted by real creation date." },
            popularMode: "auto",
            popularProducts: [pA],
            popularSectionMeta: {
              mode: "auto",
              hasReliableSalesData: false,
              message: "No eligible non-cancelled order sales data is available yet.",
            },
          },
          products: [pA, pB, pC],
        },
      });
    }
    if (url === "/categories") {
      return Promise.resolve({ data: { Rosaries: [], Statues: [], Photos: [], Cross: [], Keychain: [], Others: [] } });
    }
    return Promise.resolve({ data: [pA, pB, pC] });
  });

  API.put.mockImplementation((_url, body) =>
    Promise.resolve({
      data: {
        message: "Homepage settings saved and published.",
        settings: { ...body, updatedAt: "2026-12-09T08:00:00Z" },
        resolved: {
          heroMode: body.heroMode,
          heroLabel: body.heroLabel,
          carouselEnabled: body.carouselEnabled,
          heroSlides: [pA],
          categories: mockCats,
          newArrivalsMode: body.newArrivalsMode,
          newArrivalsProducts: [pB, pA],
          popularMode: body.popularMode,
          popularProducts: [pC],
        },
      },
    })
  );

  renderWithAppProviders(<Admin />, {
    authOverrides: { token: "admin-tok-2", user: { isAdmin: true, username: "Admin" } },
  });

  fireEvent.click(await screen.findByRole("tab", { name: "Homepage Management" }));
  expect(await screen.findByRole("heading", { name: "4. New Arrivals Section" })).toBeInTheDocument();
  expect(screen.getByText(/No eligible non-cancelled order sales data is available yet/i)).toBeInTheDocument();

  const newArrivalsSection = screen.getByTestId("hm-section-newArrivals");
  const popularSection = screen.getByTestId("hm-section-popular");

  // Switch New Arrivals to manual, select pA then pB then pC, remove pC, move pB up -> [pB, pA]
  fireEvent.click(within(newArrivalsSection).getByLabelText(/Manual Selection/i));
  const naPicker = within(newArrivalsSection).getByRole("listbox");
  fireEvent.click(within(naPicker).getByText("Crystal Bead Rosary"));
  fireEvent.click(within(naPicker).getByText("Olive Cross Stand"));
  fireEvent.click(within(naPicker).getByText("Velankanni Shrine Statue"));
  fireEvent.click(
    within(newArrivalsSection).getByRole("button", { name: /Remove Velankanni Shrine Statue/i })
  );
  fireEvent.click(
    within(newArrivalsSection).getByRole("button", { name: /Move Olive Cross Stand up/i })
  );

  // Switch Popular Products to manual, select pC
  fireEvent.click(within(popularSection).getByLabelText(/Manual Selection/i));
  const popPicker = within(popularSection).getByRole("listbox");
  fireEvent.click(within(popPicker).getByText("Velankanni Shrine Statue"));

  fireEvent.click(screen.getByRole("button", { name: /Save & Publish/i }));
  expect(await screen.findByText(/Homepage settings saved and published/i)).toBeInTheDocument();

  expect(API.put).toHaveBeenCalledWith(
    "/homepage/admin",
    expect.objectContaining({
      newArrivalsMode: "manual",
      newArrivalsProductIds: ["cur_b", "cur_a"],
      popularMode: "manual",
      popularProductIds: ["cur_c"],
    })
  );
});

test("Home hero renders distinct per-card badge, title, description, and image across multiple slides", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/homepage") {
      return Promise.resolve({
        data: {
          resolved: {
            heroMode: "featured",
            heroLabel: "Featured Product",
            carouselEnabled: true,
            slideCount: 3,
            heroSlides: [
              {
                cardId: "hero-card-1",
                _id: "h_prod_1",
                heroLabel: "Spotlight #1",
                name: "Card One Rosary",
                description: "First card rosary copy",
                image: "https://example.com/hero1.jpg",
                price: 250,
                mrp: 300,
                category: "Rosaries",
              },
              {
                cardId: "hero-card-2",
                _id: "h_prod_2",
                heroLabel: "Statue Pick",
                name: "Card Two Statue",
                description: "Second card marble statue copy",
                image: "https://example.com/hero2.jpg",
                price: 1200,
                mrp: 1500,
                category: "Statues",
              },
              {
                cardId: "hero-card-3",
                _id: "h_prod_3",
                heroLabel: "Cross Edition",
                name: "Card Three Cross",
                description: "Third card olive cross copy",
                image: "https://example.com/hero3.jpg",
                price: 490,
                mrp: 600,
                category: "Cross",
              },
            ],
            categories: [],
          },
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Home />);

  expect(await screen.findByRole("heading", { name: "Card One Rosary" })).toBeInTheDocument();
  expect(screen.getByText("Spotlight #1")).toBeInTheDocument();
  expect(screen.getByText("First card rosary copy")).toBeInTheDocument();

  const nextBtn = screen.getByRole("button", { name: /Next featured item/i });
  fireEvent.click(nextBtn);
  expect(await screen.findByRole("heading", { name: "Card Two Statue" })).toBeInTheDocument();
  expect(screen.getByText("Statue Pick")).toBeInTheDocument();
  expect(screen.getByText("Second card marble statue copy")).toBeInTheDocument();

  fireEvent.click(nextBtn);
  expect(await screen.findByRole("heading", { name: "Card Three Cross" })).toBeInTheDocument();
  expect(screen.getByText("Cross Edition")).toBeInTheDocument();
  expect(screen.getByText("Third card olive cross copy")).toBeInTheDocument();
});

test("Admin Homepage Management independently edits, reorders, adds, deletes, previews, saves, and persists multiple hero cards without altering Popular Items or New Arrivals", async () => {
  const p1 = {
    _id: "hm_p1",
    name: "Silver Hand Rosary",
    description: "Original silver rosary description",
    category: "Rosaries",
    price: 220,
    mrp: 280,
    stock: 15,
    image: "https://res.cloudinary.com/demo/image/upload/p1.jpg",
    images: [
      "https://res.cloudinary.com/demo/image/upload/p1.jpg",
      "https://res.cloudinary.com/demo/image/upload/p1-alt.jpg",
    ],
  };
  const p2 = {
    _id: "hm_p2",
    name: "Velankanni Mother Mary Statue",
    description: "Original marble finish statue",
    category: "Statues",
    price: 1250,
    mrp: 1500,
    stock: 8,
    image: "https://res.cloudinary.com/demo/image/upload/p2.jpg",
    images: ["https://res.cloudinary.com/demo/image/upload/p2.jpg"],
  };
  const p3 = {
    _id: "hm_p3",
    name: "Olive Wood Wall Cross",
    description: "Original olive cross copy",
    category: "Cross",
    price: 540,
    mrp: 680,
    stock: 10,
    image: "https://res.cloudinary.com/demo/image/upload/p3.jpg",
    images: ["https://res.cloudinary.com/demo/image/upload/p3.jpg"],
  };
  const p4 = {
    _id: "hm_p4",
    name: "Holy Family Frame",
    description: "Framed devotional print",
    category: "Photos",
    price: 390,
    mrp: 450,
    stock: 12,
    image: "https://res.cloudinary.com/demo/image/upload/p4.jpg",
    images: ["https://res.cloudinary.com/demo/image/upload/p4.jpg"],
  };

  const mockCats = [
    { category: "Rosaries", visible: true, order: 0 },
    { category: "Statues", visible: true, order: 1 },
    { category: "Photos", visible: true, order: 2 },
    { category: "Cross", visible: true, order: 3 },
    { category: "Keychain", visible: true, order: 4 },
    { category: "Others", visible: true, order: 5 },
  ];

  // Mutable persisted store across save + refresh in this test
  let persistedDbState = {
    heroMode: "featured",
    featuredProductId: p1._id,
    heroLabel: "Featured Product",
    carouselEnabled: true,
    slideCount: 3,
    heroCards: [
      {
        cardId: "hero-card-1",
        productId: p1._id,
        label: "Slide #1 Badge",
        title: p1.name,
        description: p1.description,
        image: p1.image,
        order: 0,
      },
      {
        cardId: "hero-card-2",
        productId: p2._id,
        label: "Slide #2 Badge",
        title: p2.name,
        description: p2.description,
        image: p2.image,
        order: 1,
      },
      {
        cardId: "hero-card-3",
        productId: p3._id,
        label: "Slide #3 Badge",
        title: p3.name,
        description: p3.description,
        image: p3.image,
        order: 2,
      },
    ],
    categories: mockCats,
    newArrivalsMode: "manual",
    newArrivalsProductIds: [p3._id, p1._id],
    newArrivalsCount: 2,
    popularMode: "manual",
    popularProductIds: [p2._id, p4._id],
    popularCount: 2,
    updatedAt: "2026-12-10T06:00:00Z",
  };

  const prodMap = new Map([p1, p2, p3, p4].map((p) => [p._id, p]));
  const resolveMockFromDb = (state) => ({
    heroMode: state.heroMode,
    heroLabel: state.heroLabel,
    carouselEnabled: state.carouselEnabled,
    slideCount: state.slideCount,
    heroCards: state.heroCards,
    heroSlides: state.heroCards.map((c) => {
      const base = prodMap.get(c.productId) || p1;
      return {
        ...base,
        cardId: c.cardId,
        heroLabel: c.label || state.heroLabel,
        name: c.title || base.name,
        description: c.description || base.description,
        image: c.image || base.image,
      };
    }),
    categories: state.categories.filter((c) => c.visible),
    newArrivalsMode: state.newArrivalsMode,
    newArrivalsProducts: state.newArrivalsProductIds.map((id) => prodMap.get(id)).filter(Boolean),
    newArrivalsMeta: { mode: "manual", message: "Showing 2 manually curated item(s)" },
    popularMode: state.popularMode,
    popularProducts: state.popularProductIds.map((id) => prodMap.get(id)).filter(Boolean),
    popularSectionMeta: { mode: "manual", message: "Showing 2 manually curated item(s)" },
  });

  API.get.mockImplementation((url) => {
    if (url === "/homepage/admin") {
      return Promise.resolve({
        data: {
          settings: persistedDbState,
          resolved: resolveMockFromDb(persistedDbState),
          products: [p1, p2, p3, p4],
        },
      });
    }
    if (url === "/categories") {
      return Promise.resolve({
        data: { Rosaries: [], Statues: [], Photos: [], Cross: [], Keychain: [], Others: [] },
      });
    }
    return Promise.resolve({ data: [p1, p2, p3, p4] });
  });

  API.post.mockImplementation((url, body) => {
    if (url === "/homepage/admin/hero/preview") {
      const tempState = {
        ...persistedDbState,
        heroMode: body.heroMode,
        featuredProductId: body.featuredProductId,
        heroLabel: body.heroLabel,
        carouselEnabled: body.carouselEnabled,
        slideCount: body.slideCount,
        heroCards: body.heroCards,
      };
      return Promise.resolve({
        data: { settings: tempState, resolved: resolveMockFromDb(tempState) },
      });
    }
    return Promise.resolve({ data: {} });
  });

  API.put.mockImplementation((url, body) => {
    if (url === "/homepage/admin/hero") {
      // Strictly preserves newArrivals* and popular* and categories
      persistedDbState = {
        ...persistedDbState,
        heroMode: body.heroMode,
        featuredProductId: body.featuredProductId,
        heroLabel: body.heroLabel,
        carouselEnabled: body.carouselEnabled,
        slideCount: body.slideCount,
        heroCards: body.heroCards,
        updatedAt: "2026-12-10T09:00:00Z",
      };
      return Promise.resolve({
        data: {
          message: "Hero carousel settings saved and published.",
          settings: persistedDbState,
          resolved: resolveMockFromDb(persistedDbState),
        },
      });
    }
    return Promise.resolve({ data: {} });
  });

  const view = renderWithAppProviders(<Admin />, {
    authOverrides: { token: "admin-tok-hero", user: { isAdmin: true, username: "Admin" } },
  });

  fireEvent.click(await screen.findByRole("tab", { name: "Homepage Management" }));
  expect(await screen.findByTestId("hm-hero-carousel-editor")).toBeInTheDocument();

  // Select and edit Card #2 independently
  fireEvent.click(screen.getByRole("button", { name: "Edit hero card 2" }));
  expect(screen.getByLabelText("Editing Hero Card #2")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Card Badge / Label"), {
    target: { value: "Edited Sanctuary Badge" },
  });
  fireEvent.change(screen.getByLabelText("Card Heading / Title"), {
    target: { value: "Edited Sanctuary Statue Card 2" },
  });
  fireEvent.change(screen.getByLabelText("Card Short Description"), {
    target: { value: "Edited second card description" },
  });
  fireEvent.change(screen.getByLabelText("Card Image URL"), {
    target: { value: "https://res.cloudinary.com/demo/image/upload/p2-custom.jpg" },
  });

  // Select and edit Card #3 independently without touching Card #1 or Card #2
  fireEvent.click(screen.getByRole("button", { name: "Edit hero card 3" }));
  fireEvent.change(screen.getByLabelText("Card Heading / Title"), {
    target: { value: "Edited Cross Card 3" },
  });
  fireEvent.change(screen.getByLabelText("Card Image URL"), {
    target: { value: "https://res.cloudinary.com/demo/image/upload/p3-custom.jpg" },
  });

  // Verify Card #1 still holds original Silver Hand Rosary title when switching back to Edit #1
  fireEvent.click(screen.getByRole("button", { name: "Edit hero card 1" }));
  expect(screen.getByLabelText("Card Heading / Title").value).toBe("Silver Hand Rosary");

  // Add Card #4, delete Card #1, move Card #3 (now index 1) up to index 0
  fireEvent.click(screen.getByRole("button", { name: /\+ Add Hero Card/i }));
  expect(screen.getByLabelText("Editing Hero Card #4")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Card Heading / Title"), {
    target: { value: "Added Fourth Card" },
  });

  fireEvent.click(screen.getByRole("button", { name: "Delete hero card 1" }));
  // Remaining cards are: [Edited Card #2, Edited Card #3, Added Card #4] -> Move #2 down so Card #3 is first
  fireEvent.click(screen.getByRole("button", { name: "Move hero card 2 up" }));

  // Preview hero only
  fireEvent.click(screen.getByRole("button", { name: "Preview Hero" }));
  await waitFor(() =>
    expect(API.post).toHaveBeenCalledWith(
      "/homepage/admin/hero/preview",
      expect.objectContaining({
        heroCards: expect.arrayContaining([
          expect.objectContaining({
            cardId: "hero-card-3",
            title: "Edited Cross Card 3",
            image: "https://res.cloudinary.com/demo/image/upload/p3-custom.jpg",
            order: 0,
          }),
          expect.objectContaining({
            cardId: "hero-card-2",
            label: "Edited Sanctuary Badge",
            title: "Edited Sanctuary Statue Card 2",
            description: "Edited second card description",
            image: "https://res.cloudinary.com/demo/image/upload/p2-custom.jpg",
            order: 1,
          }),
        ]),
      })
    )
  );

  // Save Hero Carousel -> uses PUT /homepage/admin/hero and preserves Popular & New Arrivals
  fireEvent.click(screen.getByRole("button", { name: "Save Hero Carousel" }));
  expect(await screen.findByText(/Hero carousel settings saved and published/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));

  expect(API.put).toHaveBeenCalledWith(
    "/homepage/admin/hero",
    expect.objectContaining({
      heroCards: expect.arrayContaining([
        expect.objectContaining({ title: "Edited Cross Card 3", order: 0 }),
        expect.objectContaining({ title: "Edited Sanctuary Statue Card 2", order: 1 }),
        expect.objectContaining({ title: "Added Fourth Card", order: 2 }),
      ]),
    })
  );

  // Unmount and re-mount to verify refresh persistence + untouched Popular Items / New Arrivals
  view.unmount();
  renderWithAppProviders(<Admin />, {
    authOverrides: { token: "admin-tok-hero", user: { isAdmin: true, username: "Admin" } },
  });
  fireEvent.click(await screen.findByRole("tab", { name: "Homepage Management" }));
  expect(await screen.findByTestId("hm-hero-carousel-editor")).toBeInTheDocument();

  expect(within(screen.getByTestId("hm-hero-card-row-0")).getByText("Edited Cross Card 3")).toBeInTheDocument();
  expect(
    within(screen.getByTestId("hm-hero-card-row-1")).getByText("Edited Sanctuary Statue Card 2")
  ).toBeInTheDocument();
  expect(within(screen.getByTestId("hm-hero-card-row-2")).getByText("Added Fourth Card")).toBeInTheDocument();

  // Verify Popular Items & New Arrivals manual configurations remained 100% untouched
  expect(persistedDbState.newArrivalsMode).toBe("manual");
  expect(persistedDbState.newArrivalsProductIds).toEqual([p3._id, p1._id]);
  expect(persistedDbState.popularMode).toBe("manual");
  expect(persistedDbState.popularProductIds).toEqual([p2._id, p4._id]);
});

test("ProductDetails pincode handles guest, saved/unsaved user, late auth load, logout, backspace/select-delete/clear, product switch, slow & failed API without restoring cleared pincode", async () => {
  const prodA = {
    _id: "pin_test_prod_1",
    name: "Velankanni Rosary",
    category: "Rosaries",
    price: 250,
    mrp: 300,
    stock: 10,
    image: "https://example.com/rosary.jpg",
    description: "Handcrafted rosary.",
    reviews: [],
  };
  const prodB = {
    _id: "pin_test_prod_2",
    name: "Brass Shrine Lamp",
    category: "Lights",
    price: 550,
    mrp: 700,
    stock: 8,
    image: "https://example.com/lamp.jpg",
    description: "Traditional shrine lamp.",
    reviews: [],
  };

  API.get.mockImplementation((url) => {
    if (url.startsWith("/products/pin_test_prod_2")) return Promise.resolve({ data: prodB });
    if (url.startsWith("/products/")) return Promise.resolve({ data: prodA });
    if (url === "/products") return Promise.resolve({ data: [prodA, prodB] });
    return Promise.resolve({ data: {} });
  });

  let slowResolve = null;
  API.post.mockImplementation((url, body) => {
    if (url === "/orders/delivery-estimate") {
      if (body.pincode === "611001") {
        return Promise.resolve({
          data: {
            available: true,
            pincode: "611001",
            zoneName: "Nagapattinam & Nearby Districts",
            label: "3–5 days",
            district: "Nagapattinam",
            state: "Tamil Nadu",
          },
        });
      }
      if (body.pincode === "600001") {
        return new Promise((resolve) => {
          slowResolve = resolve;
        });
      }
      if (body.pincode === "500001") {
        return Promise.resolve({
          data: {
            available: true,
            pincode: "500001",
            zoneName: "Nearby States",
            label: "6–8 days",
            district: "Hyderabad",
            state: "Telangana",
          },
        });
      }
      if (body.pincode === "400001") {
        return Promise.reject({ response: { status: 400, data: { reason: "INVALID_PINCODE", message: "Invalid test pincode" } } });
      }
    }
    return Promise.resolve({ data: {} });
  });

  const savedUser = {
    _id: "cust_pin_1",
    username: "Devotee",
    email: "devotee@example.com",
    address: "Beach Road, Nagapattinam, Tamil Nadu - 611001",
    isAdmin: false,
  };
  const userWithoutPin = {
    _id: "cust_pin_2",
    username: "NoPinUser",
    email: "nopin@example.com",
    address: "Velankanni",
    isAdmin: false,
  };

  // A. Guest starts empty; Logged-in user without pincode stays empty
  const { unmount: unmountGuest } = renderWithAppProviders(
    <Routes>
      <Route path="/product/:id" element={<ProductDetails />} />
    </Routes>,
    { route: "/product/pin_test_prod_1" }
  );
  const guestPin = await screen.findByLabelText(/Enter 6-digit delivery PIN code/i);
  expect(guestPin.value).toBe("");
  unmountGuest();

  const { unmount: unmountNoPin } = renderWithAppProviders(
    <Routes>
      <Route path="/product/:id" element={<ProductDetails />} />
    </Routes>,
    { route: "/product/pin_test_prod_1", authOverrides: { token: "tok2", user: userWithoutPin } }
  );
  const noPinInput = await screen.findByLabelText(/Enter 6-digit delivery PIN code/i);
  expect(noPinInput.value).toBe("");
  unmountNoPin();

  // B. Late-loading auth user (null -> partial -> full with saved pincode) prefills once
  let authState = {
    user: null,
    token: null,
    login: jest.fn(),
    logout: jest.fn(),
    updateUser: jest.fn(),
    authLoaded: false,
    cartCount: 0,
    setCartCount: jest.fn(),
  };
  const renderStatefulProduct = (route = "/product/pin_test_prod_1") =>
    render(
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={authState}>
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

  const { rerender, unmount: unmountLateAuth } = renderStatefulProduct();
  const pinInput = await screen.findByLabelText(/Enter 6-digit delivery PIN code/i);
  expect(pinInput.value).toBe("");

  authState = { ...authState, token: "tok1", user: { email: savedUser.email }, authLoaded: true };
  rerender(
    <MemoryRouter initialEntries={["/product/pin_test_prod_1"]}>
      <AuthContext.Provider value={authState}>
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
  expect(pinInput.value).toBe("");

  authState = { ...authState, user: savedUser };
  rerender(
    <MemoryRouter initialEntries={["/product/pin_test_prod_1"]}>
      <AuthContext.Provider value={authState}>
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
  await waitFor(() => expect(pinInput.value).toBe("611001"));

  // C. Check 611001, then delete digit-by-digit via Backspace without old pin returning
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(await screen.findByText(/Estimated delivery to/i)).toHaveTextContent(/3–5 days/i);

  let curr = "611001";
  while (curr.length > 0) {
    curr = curr.slice(0, -1);
    fireEvent.change(pinInput, { target: { value: curr } });
    expect(pinInput.value).toBe(curr);
  }
  expect(pinInput.value).toBe("");
  expect(screen.queryByText(/Estimated delivery to/i)).not.toBeInTheDocument();

  // D. Even if user object updates later or customer switches to Product B, cleared pin stays empty!
  fireEvent.click(screen.getByRole("link", { name: /Brass Shrine Lamp/i }));
  expect(await screen.findByRole("heading", { name: "Brass Shrine Lamp" })).toBeInTheDocument();
  expect(screen.getByLabelText(/Enter 6-digit delivery PIN code/i).value).toBe("");

  // E. Slow API response from 600001 must NOT overwrite if user clears or checks 500001 before resolve
  const switchedInput = screen.getByLabelText(/Enter 6-digit delivery PIN code/i);
  fireEvent.change(switchedInput, { target: { value: "600001" } });
  fireEvent.click(screen.getByRole("button", { name: "Check" }));

  // Clear while 600001 is still pending, then enter 500001 and check
  fireEvent.click(screen.getByRole("button", { name: "Clear pincode" }));
  expect(switchedInput.value).toBe("");
  fireEvent.change(switchedInput, { target: { value: "500001" } });
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(await screen.findByText(/Estimated delivery to/i)).toHaveTextContent(/6–8 days/i);

  // Now resolve the stale slow 600001 lookup -> must be ignored!
  slowResolve({
    data: { available: true, pincode: "600001", zoneName: "Rest of Tamil Nadu", label: "5–7 days" },
  });
  await Promise.resolve();
  expect(switchedInput.value).toBe("500001");
  expect(screen.getByText(/Estimated delivery to/i)).toHaveTextContent(/500001/);

  // F. Failed API request + Clear removes error without restoring 611001
  fireEvent.change(switchedInput, { target: { value: "400001" } });
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Invalid test pincode/i);
  fireEvent.click(screen.getByRole("button", { name: "Clear pincode" }));
  expect(switchedInput.value).toBe("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  // G. Incomplete/empty submit does not call API
  const callsBeforeBadPin = API.post.mock.calls.length;
  fireEvent.change(switchedInput, { target: { value: "6000" } });
  fireEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/valid 6-digit Indian PIN code/i);
  expect(API.post.mock.calls.length).toBe(callsBeforeBadPin);

  // H. Logout clears cleanly; full page refresh (fresh mount) re-prefills saved user PIN
  authState = { ...authState, user: null, token: null };
  rerender(
    <MemoryRouter initialEntries={["/product/pin_test_prod_2"]}>
      <AuthContext.Provider value={authState}>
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
  await waitFor(() =>
    expect(screen.getByLabelText(/Enter 6-digit delivery PIN code/i).value).toBe("")
  );
  unmountLateAuth();

  const { unmount: unmountRefreshed } = renderWithAppProviders(
    <Routes>
      <Route path="/product/:id" element={<ProductDetails />} />
    </Routes>,
    { route: "/product/pin_test_prod_1", authOverrides: { token: "tok1", user: savedUser } }
  );
  const refreshedInput = await screen.findByLabelText(/Enter 6-digit delivery PIN code/i);
  await waitFor(() => expect(refreshedInput.value).toBe("611001"));
  unmountRefreshed();
});

test("Documents the 1200x1500 (4:5) hero image standard without adding image-resizing controls", () => {
  const fs = require("fs");
  const path = require("path");
  expect(HERO_IMAGE_STANDARD.width).toBe(1200);
  expect(HERO_IMAGE_STANDARD.height).toBe(1500);
  expect(HERO_IMAGE_STANDARD.aspectRatio).toBe("4:5");
  expect(fs.existsSync(path.join(process.cwd(), "docs", "HERO_IMAGE_STANDARD.md"))).toBe(true);

  const homeCss = fs.readFileSync(path.join(process.cwd(), "src", "styles", "Home.css"), "utf8");
  const baseBlock = homeCss.split("@media (max-width: 1024px)")[0] || "";
  expect(baseBlock).toMatch(/max-width:\s*1120px/);
  expect(baseBlock).toMatch(/hero-mobile-corner-tl[\s\S]*display:\s*block/);
  expect(baseBlock).toMatch(/hero-left-panel[\s\S]*order:\s*2[\s\S]*background:\s*transparent/);
  expect(baseBlock).toMatch(/\.cover-img-box\s*\{[\s\S]*border:\s*none[\s\S]*background:\s*transparent/);
  expect(baseBlock).toMatch(/object-fit:\s*contain/);
  expect(baseBlock).toMatch(/mask-image:\s*radial-gradient/);
  expect(baseBlock).toMatch(/hero-right-text[\s\S]*order:\s*1/);
  expect(homeCss).toContain("@media (max-width: 820px)");
  expect(homeCss).toContain("@media (max-width: 640px)");
  expect(homeCss).toContain("@media (max-width: 480px)");
});

test("Home hero renders consistent slides with clean broken-image fallback recovery across navigation", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/homepage") {
      return Promise.resolve({
        data: {
          resolved: {
            heroMode: "featured",
            heroLabel: "Featured Product",
            carouselEnabled: true,
            slideCount: 4,
            heroSlides: [
              {
                cardId: "hero-card-1",
                _id: "img_p1",
                heroLabel: "Square Pick",
                name: "Square Rosary",
                description: "Balanced square photo",
                image: "https://example.com/square.jpg",
                price: 200,
                mrp: 250,
                category: "Rosaries",
              },
              {
                cardId: "hero-card-2",
                _id: "img_p2",
                heroLabel: "Portrait Statue",
                name: "Tall Statue",
                description: "Portrait 4:5 statue",
                image: "https://example.com/portrait.jpg",
                price: 1200,
                mrp: 1500,
                category: "Statues",
              },
              {
                cardId: "hero-card-3",
                _id: "img_p3",
                heroLabel: "Banner Promo",
                name: "Wide Festival Banner",
                description: "Promotional wide banner",
                image: "https://example.com/banner.jpg",
                price: 499,
                mrp: 650,
                category: "Others",
              },
              {
                cardId: "hero-card-4",
                _id: "img_p4",
                heroLabel: "Broken Test",
                name: "Cross Fallback Item",
                description: "Fallback check item",
                image: "https://example.com/broken-image.jpg",
                price: 350,
                mrp: 400,
                category: "Cross",
              },
            ],
            categories: [],
          },
        },
      });
    }
    return Promise.resolve({ data: [] });
  });

  renderWithAppProviders(<Home />);

  const img1 = await screen.findByAltText("Square Rosary");
  expect(img1).toHaveAttribute("data-image-fallback", "false");

  const nextBtn = screen.getByRole("button", { name: /Next featured item/i });
  fireEvent.click(nextBtn);
  expect(await screen.findByAltText("Tall Statue")).toHaveAttribute("data-image-fallback", "false");

  fireEvent.click(nextBtn);
  expect(await screen.findByAltText("Wide Festival Banner")).toHaveAttribute("data-image-fallback", "false");

  fireEvent.click(nextBtn);
  const img4 = await screen.findByAltText("Cross Fallback Item");
  fireEvent.error(img4);
  expect(img4).toHaveAttribute("data-image-fallback", "true");
  expect(img4.getAttribute("src")).toBe(FALLBACK_IMAGE);

  // Advance back to Slide 1 -> fresh img element is NOT stuck on fallback
  fireEvent.click(nextBtn);
  const recoveredImg1 = await screen.findByAltText("Square Rosary");
  expect(recoveredImg1).toHaveAttribute("data-image-fallback", "false");
  expect(recoveredImg1.getAttribute("src")).toBe("https://example.com/square.jpg");
});
