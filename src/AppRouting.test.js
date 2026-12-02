import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import API from "./api";
import { AppContent } from "./App";
import { AuthContext } from "./context/AuthContext";
import { ModalProvider } from "./context/ModalContext";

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

const renderAtRoute = (initialEntry, authOverrides = {}) => {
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
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthContext.Provider value={authValue}>
        <ModalProvider>
          <AppContent />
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

  API.get.mockImplementation((url) => {
    if (url === "/cart") return Promise.resolve({ data: { items: [] } });
    if (url === "/users/profile") {
      return Promise.resolve({
        data: { username: "Devotee", mobile: "9876543210", address: "Temple Street", isAdmin: false },
      });
    }
    if (url === "/categories") return Promise.resolve({ data: {} });
    return Promise.resolve({ data: [] });
  });
});

test("unauthenticated /checkout redirects via /cart protection to /login", async () => {
  renderAtRoute("/checkout");
  expect(await screen.findByText(/Welcome Back/i)).toBeInTheDocument();
});

test("authenticated regular user /checkout redirects to /cart and renders Cart page", async () => {
  sessionStorage.setItem("token", "user-session-jwt");
  renderAtRoute("/checkout", {
    token: "user-session-jwt",
    user: { username: "Devotee", isAdmin: false },
  });

  expect(await screen.findByRole("heading", { name: /Your Cart/i })).toBeInTheDocument();
  expect(await screen.findByText(/Your cart is empty\./i)).toBeInTheDocument();
});

test("authenticated admin /checkout preserves /cart userOnly protection and redirects to /admin", async () => {
  sessionStorage.setItem("token", "admin-session-jwt");
  renderAtRoute("/checkout", {
    token: "admin-session-jwt",
    user: { username: "Admin", isAdmin: true },
  });

  expect(await screen.findByRole("heading", { name: /Admin Storefront Dashboard/i })).toBeInTheDocument();
});

test("unknown route renders user-friendly 404 page with working link back to homepage", async () => {
  renderAtRoute("/some/unknown/page");

  expect(await screen.findByRole("heading", { name: /^404$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /Page Not Found/i })).toBeInTheDocument();

  const homeLink = screen.getByRole("link", { name: /Back to Homepage/i });
  expect(homeLink).toHaveAttribute("href", "/");

  fireEvent.click(homeLink);
  expect(await screen.findByText(/Shop By Category/i)).toBeInTheDocument();
});

test("unauthenticated /admin remains protected and redirects to /login", async () => {
  renderAtRoute("/admin");
  expect(await screen.findByText(/Welcome Back/i)).toBeInTheDocument();
});
