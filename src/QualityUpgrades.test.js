import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen, fireEvent } from "@testing-library/react";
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
    screen.getByText((_content, node) => node?.tagName === "P" && node.textContent === "Total: ₹700")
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
