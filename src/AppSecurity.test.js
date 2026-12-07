import React from "react";
import fs from "fs";
import path from "path";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import API from "./api";
import { AuthProvider, AuthContext } from "./context/AuthContext";
import { ModalProvider } from "./context/ModalContext";
import Login from "./pages/Login";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Cart, { isPreviewHostname } from "./pages/Cart";
import Orders from "./pages/Orders";
import Admin from "./pages/Admin";
import Home from "./pages/Home";
import Navbar from "./components/Navbar";

if (!global.TextEncoder) {
  const { TextEncoder, TextDecoder } = require("util");
  global.TextEncoder = TextEncoder;
  global.TextDecoder = TextDecoder;
}

const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: "/", search: "" }),
  useParams: () => ({ id: "prod-1" }),
  Link: ({ children, to, ...rest }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

jest.mock("./api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const renderWithProviders = (ui, { authValue } = {}) => {
  if (authValue) {
    return render(
      <AuthContext.Provider value={authValue}>
        <ModalProvider>{ui}</ModalProvider>
      </AuthContext.Provider>
    );
  }
  return render(
    <AuthProvider>
      <ModalProvider>{ui}</ModalProvider>
    </AuthProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.scrollTo = jest.fn();
  global.URL.createObjectURL = jest.fn(() => "blob:mock-preview");
  process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_test_mock_key";
  API.get.mockResolvedValue({ data: [] });
});

test("Login stores token in sessionStorage when Remember Me is unchecked and clears stale localStorage", async () => {
  localStorage.setItem("token", "stale-local-token");
  localStorage.setItem("user", JSON.stringify({ username: "Old User" }));

  API.post.mockResolvedValueOnce({
    data: {
      token: "new-session-jwt",
      user: { username: "New User", email: "new@example.com", isAdmin: false, isVerified: true },
    },
  });
  API.get.mockResolvedValue({ data: { items: [] } });

  renderWithProviders(<Login />);

  fireEvent.change(screen.getByPlaceholderText(/Email or Mobile Number/i), {
    target: { value: "new@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Password/i), {
    target: { value: "StrongPass@123" },
  });

  const rememberCheckbox = screen.getByLabelText(/Remember Me/i);
  expect(rememberCheckbox).toBeChecked();
  fireEvent.click(rememberCheckbox);
  expect(rememberCheckbox).not.toBeChecked();

  fireEvent.click(screen.getByRole("button", { name: /^Login$/i }));

  await waitFor(() => {
    expect(sessionStorage.getItem("token")).toBe("new-session-jwt");
  });
  expect(API.post).toHaveBeenCalledWith(
    "/users/login",
    expect.objectContaining({ rememberMe: false })
  );
  expect(localStorage.getItem("token")).toBeNull();
  expect(localStorage.getItem("rememberMe")).toBe("false");
  expect(mockNavigate).toHaveBeenCalledWith("/");
});

test("AuthProvider logout clears both localStorage and sessionStorage", async () => {
  localStorage.setItem("token", "tok1");
  localStorage.setItem("user", JSON.stringify({ username: "U1", isAdmin: false }));
  sessionStorage.setItem("token", "tok1");
  sessionStorage.setItem("user", JSON.stringify({ username: "U1" }));

  API.get.mockResolvedValue({ data: { username: "U1", isAdmin: false } });
  API.post.mockResolvedValueOnce({ data: { message: "Logged out" } });

  const LogoutTrigger = () => {
    const { logout, user } = React.useContext(AuthContext);
    return (
      <div>
        <span>{user?.username || "anon"}</span>
        <button onClick={logout}>Do Logout</button>
      </div>
    );
  };

  renderWithProviders(<LogoutTrigger />);
  expect(await screen.findByText("U1")).toBeInTheDocument();

  fireEvent.click(screen.getByText("Do Logout"));
  await waitFor(() => expect(API.post).toHaveBeenCalledWith("/users/logout"));
  expect(localStorage.getItem("token")).toBeNull();
  expect(sessionStorage.getItem("token")).toBeNull();
});

test("Products page renders paginated catalog (20 per page) and ProductDetails loads item details", async () => {
  const catalog = Array.from({ length: 25 }, (_, i) => ({
    _id: `prod-${i + 1}`,
    name: `Rosary Item ${i + 1}`,
    category: "Rosaries",
    subcategory: "wood rosary",
    price: 100 + i,
    mrp: 200,
    stock: 10,
    image: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
    images: ["https://res.cloudinary.com/demo/image/upload/sample.jpg"],
    reviews: [],
  }));

  API.get.mockResolvedValueOnce({ data: catalog });
  renderWithProviders(<Products />);

  expect(await screen.findByText(/Showing 1–20 of 25 products/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Next/i }));
  expect(await screen.findByText(/Showing 21–25 of 25 products/i)).toBeInTheDocument();

  API.get.mockResolvedValueOnce({ data: catalog[0] }).mockResolvedValueOnce({ data: catalog });
  renderWithProviders(<ProductDetails />, {
    authValue: { user: { username: "Buyer", isAdmin: false }, token: "tok", setCartCount: jest.fn() },
  });
  expect(await screen.findByText("Rosary Item 1")).toBeInTheDocument();
});

test("Cart checkout creates backend order, launches mocked Razorpay, and calls /orders/place", async () => {
  sessionStorage.setItem("token", "session-tok");

  API.get.mockImplementation((url) => {
    if (url === "/cart") {
      return Promise.resolve({
        data: {
          items: [
            {
              _id: "c1",
              productId: { _id: "p1", stock: 5, price: 250 },
              name: "Cross Pendant",
              price: 250,
              quantity: 2,
              image: "https://res.cloudinary.com/demo/image/upload/cross.jpg",
            },
          ],
        },
      });
    }
    if (url === "/users/profile") {
      return Promise.resolve({
        data: { username: "Buyer", mobile: "9876543210", address: "Beach Road, Velankanni" },
      });
    }
    return Promise.resolve({ data: [] });
  });

  API.post.mockImplementation((url) => {
    if (url === "/payment/create-order") return Promise.resolve({ data: { orderId: "rzp_order_123", amount: 500 } });
    if (url === "/orders/place") return Promise.resolve({ data: { message: "Order placed successfully" } });
    return Promise.resolve({ data: {} });
  });

  let capturedOptions = null;
  window.Razorpay = function MockRazorpay(opts) {
    capturedOptions = opts;
    this.open = () => {
      opts.handler({
        razorpay_order_id: opts.order_id,
        razorpay_payment_id: "pay_mock_999",
        razorpay_signature: "sig_mock_999",
      });
    };
  };

  renderWithProviders(<Cart />, { authValue: { setCartCount: jest.fn() } });
  expect(await screen.findByText("Cross Pendant")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Proceed to Checkout/i }));
  fireEvent.click(screen.getByRole("button", { name: /Confirm & Pay/i }));
  fireEvent.click(screen.getByRole("button", { name: /Yes, Pay Now/i }));

  await waitFor(() => expect(API.post).toHaveBeenCalledWith(
    "/orders/place",
    expect.objectContaining({
      razorpay_order_id: "rzp_order_123",
      razorpay_payment_id: "pay_mock_999",
      razorpay_signature: "sig_mock_999",
    }),
    expect.any(Object)
  ));
  expect(capturedOptions.key).toBe("rzp_test_mock_key");
});

test("Orders page renders order history including StockIssue reconciliation status", async () => {
  sessionStorage.setItem("token", "session-tok");
  API.get.mockResolvedValueOnce({
    data: [
      {
        _id: "abcdef123456",
        status: "StockIssue",
        totalAmount: 500,
        createdAt: new Date().toISOString(),
        customerName: "Buyer",
        mobile: "9876543210",
        address: "Velankanni",
        items: [{ _id: "i1", productId: "p1", name: "Holy Statue", price: 500, quantity: 1, image: "https://example.com/a.jpg" }],
      },
    ],
  });

  renderWithProviders(<Orders />);
  expect(await screen.findByText(/Needs Support Review/i)).toBeInTheDocument();
  expect(screen.getByText(/Manual Support Review \(StockIssue\)/i)).toBeInTheDocument();
});

test("Admin page rejects invalid file upload type/size and sends only allowlisted fields on product add", async () => {
  API.get.mockImplementation((url) => {
    if (url === "/products") return Promise.resolve({ data: [] });
    if (url === "/categories") return Promise.resolve({ data: { Rosaries: ["wood rosary"] } });
    return Promise.resolve({ data: [] });
  });

  renderWithProviders(<Admin />, {
    authValue: { user: { username: "Admin", isAdmin: true }, authLoaded: true },
  });

  expect(await screen.findByText(/Admin Storefront Dashboard/i)).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText(/e.g. Olive Wood Rosary/i), { target: { value: "Blessed Rosary" } });
  const selects = screen.getAllByRole("combobox");
  fireEvent.change(selects[0], { target: { value: "Rosaries" } });
  fireEvent.change(selects[1], { target: { value: "wood rosary" } });
  fireEvent.change(screen.getByPlaceholderText(/₹ MRP/i), { target: { value: "200" } });
  fireEvent.change(screen.getByPlaceholderText(/₹ Selling Price/i), { target: { value: "150" } });
  fireEvent.change(screen.getByPlaceholderText(/e.g. 50/i), { target: { value: "10" } });

  const mainInput = screen.getByTestId("main-image-input");
  const extraInput = screen.getByTestId("extra-images-input");

  // Attempt invalid SVG upload
  const badSvg = new File(["<svg></svg>"], "evil.svg", { type: "image/svg+xml" });
  fireEvent.change(mainInput, { target: { files: [badSvg] } });

  fireEvent.click(screen.getByRole("button", { name: /Add Product/i }));
  expect(await screen.findByText(/Choose a JPG, PNG or WebP image smaller than 5 MB\./i)).toBeInTheDocument();
  expect(API.post).not.toHaveBeenCalled();

  // Attempt invalid additional file
  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));
  const goodImg = new File(["jpg"], "ok.jpg", { type: "image/jpeg" });
  const badExtra = new File(["exe"], "bad.exe", { type: "application/x-msdownload" });
  fireEvent.change(mainInput, { target: { files: [goodImg] } });
  fireEvent.change(extraInput, { target: { files: [badExtra] } });

  fireEvent.click(screen.getByRole("button", { name: /Add Product/i }));
  expect(await screen.findByText(/All additional images must be JPG, PNG or WebP smaller than 5 MB\./i)).toBeInTheDocument();
  expect(API.post).not.toHaveBeenCalled();

  // Valid signed upload requests backend signature and submits only allowlisted fields
  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));
  fireEvent.change(extraInput, { target: { files: [] } });
  global.fetch = jest.fn().mockResolvedValue({
    json: async () => ({ secure_url: "https://res.cloudinary.com/demo/image/upload/blessed.jpg" }),
  });
  API.post.mockImplementation((url) => {
    if (url === "/products/upload-signature") {
      return Promise.resolve({
        data: {
          signature: "mock-sha1-sig",
          timestamp: 1700000000,
          apiKey: "mock_api_key",
          cloudName: "mock_cloud",
          folder: "sri-gayathri-products",
          allowed_formats: "jpg,jpeg,png,webp",
        },
      });
    }
    return Promise.resolve({ data: { message: "Product added" } });
  });

  fireEvent.click(screen.getByRole("button", { name: /Add Product/i }));
  await waitFor(() => expect(API.post).toHaveBeenCalledWith(
    "/products/upload-signature",
    expect.objectContaining({ fileType: "image/jpeg" })
  ));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    "https://api.cloudinary.com/v1_1/mock_cloud/image/upload",
    expect.objectContaining({ method: "POST" })
  ));
  const uploadedFormData = global.fetch.mock.calls[0][1].body;
  expect(uploadedFormData.get("upload_preset")).toBeNull();
  expect(uploadedFormData.get("signature")).toBe("mock-sha1-sig");
  expect(uploadedFormData.get("api_key")).toBe("mock_api_key");
  await waitFor(() => expect(API.post).toHaveBeenCalledWith(
    "/products/add",
    expect.objectContaining({
      name: "Blessed Rosary",
      category: "Rosaries",
      subcategory: "wood rosary",
      image: "https://res.cloudinary.com/demo/image/upload/blessed.jpg",
      mrp: 200,
      price: 150,
      stock: 10,
    })
  ));
});

test("Home and Navbar preserve category cards, category photo order, and navigation links", async () => {
  API.get.mockResolvedValue({ data: [] });

  renderWithProviders(
    <>
      <Navbar />
      <Home />
    </>
  );

  expect(await screen.findByText(/Shop By Category/i)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Home$/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Products$/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^About$/i })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Contact$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /^Rosaries$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /^Statues$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /^Photos$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /^Cross$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /^Keychain$/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /^Others$/i })).toBeInTheDocument();
});

describe("Cart checkout initialization safety guards", () => {
  const originalLocation = window.location;

  const setMockHostname = (hostname) => {
    delete window.location;
    window.location = { ...originalLocation, hostname };
  };

  const renderCartAndTriggerCheckout = async () => {
    sessionStorage.setItem("token", "session-tok");
    API.get.mockImplementation((url) => {
      if (url === "/cart") {
        return Promise.resolve({
          data: {
            items: [
              {
                _id: "c1",
                productId: { _id: "p1", stock: 5, price: 250 },
                name: "Cross Pendant",
                price: 250,
                quantity: 2,
                image: "https://res.cloudinary.com/demo/image/upload/cross.jpg",
              },
            ],
          },
        });
      }
      if (url === "/users/profile") {
        return Promise.resolve({
          data: { username: "Buyer", mobile: "9876543210", address: "Beach Road, Velankanni" },
        });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<Cart />, { authValue: { setCartCount: jest.fn() } });
    expect(await screen.findByText("Cross Pendant")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Proceed to Checkout/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm & Pay/i }));
    fireEvent.click(screen.getByRole("button", { name: /Yes, Pay Now/i }));
  };

  afterEach(() => {
    window.location = originalLocation;
    delete window.Razorpay;
  });

  test("identifies Netlify preview/branch hosts while keeping production domains intact", () => {
    expect(isPreviewHostname("deploy-preview-1--sri-gayathri-fancy-religious.netlify.app")).toBe(true);
    expect(isPreviewHostname("security-fixes--sri-gayathri-fancy-religious.netlify.app")).toBe(true);
    expect(isPreviewHostname("localhost")).toBe(true);
    expect(isPreviewHostname("www.srigayathrireligious.com")).toBe(false);
    expect(isPreviewHostname("srigayathrireligious.com")).toBe(false);
    expect(isPreviewHostname("sri-gayathri-fancy-religious.netlify.app")).toBe(false);
  });

  test("missing Razorpay key does not create a backend order", async () => {
    delete process.env.REACT_APP_RAZORPAY_KEY_ID;
    window.Razorpay = jest.fn();

    await renderCartAndTriggerCheckout();

    expect(await screen.findByText(/Payment gateway key is not configured\./i)).toBeInTheDocument();
    expect(API.post).not.toHaveBeenCalledWith("/payment/create-order", expect.anything(), expect.anything());
  });

  test("missing Razorpay SDK does not create a backend order", async () => {
    process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_test_mock_key";
    delete window.Razorpay;

    await renderCartAndTriggerCheckout();

    expect(await screen.findByText(/Payment checkout script failed to load/i)).toBeInTheDocument();
    expect(API.post).not.toHaveBeenCalledWith("/payment/create-order", expect.anything(), expect.anything());
  });

  test("preview host with rzp_live_ key is blocked before creating backend order", async () => {
    setMockHostname("deploy-preview-1--sri-gayathri-fancy-religious.netlify.app");
    process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_live_blocked_preview_sentinel";
    window.Razorpay = jest.fn();

    await renderCartAndTriggerCheckout();

    expect(await screen.findByText(/Live Razorpay payments are disabled on preview environments/i)).toBeInTheDocument();
    expect(API.post).not.toHaveBeenCalled();
    expect(window.Razorpay).not.toHaveBeenCalled();
  });

  test("preview host with rzp_test_ key proceeds to mocked checkout initialization without real payment", async () => {
    setMockHostname("deploy-preview-1--sri-gayathri-fancy-religious.netlify.app");
    process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_test_preview_mock_key";

    let initializedOptions = null;
    const mockOpen = jest.fn();
    window.Razorpay = function MockRazorpay(opts) {
      initializedOptions = opts;
      this.open = mockOpen;
    };

    API.post.mockResolvedValueOnce({ data: { orderId: "rzp_order_preview_1", amount: 500 } });

    await renderCartAndTriggerCheckout();

    await waitFor(() => expect(API.post).toHaveBeenCalledWith(
      "/payment/create-order",
      expect.objectContaining({ deliveryInstructions: "" }),
      expect.any(Object)
    ));
    await waitFor(() => expect(mockOpen).toHaveBeenCalledTimes(1));
    expect(initializedOptions.key).toBe("rzp_test_preview_mock_key");
    expect(initializedOptions.order_id).toBe("rzp_order_preview_1");
    expect(API.post).not.toHaveBeenCalledWith("/orders/place", expect.anything(), expect.anything());
  });

  test("prevents duplicate /payment/create-order calls while payment initialization is in flight and unlocks on dismiss", async () => {
    setMockHostname("deploy-preview-1--sri-gayathri-fancy-religious.netlify.app");
    process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_test_preview_mock_key";

    let resolveOrder;
    API.post.mockImplementationOnce(
      () => new Promise((resolve) => { resolveOrder = resolve; })
    );

    let capturedOptions = null;
    window.Razorpay = function MockRazorpay(opts) {
      capturedOptions = opts;
      this.open = jest.fn();
    };

    await renderCartAndTriggerCheckout();

    const confirmBtn = screen.getByRole("button", { name: /Processing\.\.\./i });
    expect(confirmBtn).toBeDisabled();
    fireEvent.click(confirmBtn);
    expect(API.post).toHaveBeenCalledTimes(1);

    resolveOrder({ data: { orderId: "rzp_order_lock_1", amount: 500 } });
    await waitFor(() => expect(capturedOptions?.order_id).toBe("rzp_order_lock_1"));

    act(() => {
      capturedOptions.modal.ondismiss();
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Confirm & Pay/i })).toBeEnabled();
    });
  });

  test("releases checkout lock when /payment/create-order fails and allows retry on second attempt", async () => {
    setMockHostname("deploy-preview-1--sri-gayathri-fancy-religious.netlify.app");
    process.env.REACT_APP_RAZORPAY_KEY_ID = "rzp_test_preview_mock_key";

    const mockOpen = jest.fn();
    let initializedOptions = null;
    window.Razorpay = function MockRazorpay(opts) {
      initializedOptions = opts;
      this.open = mockOpen;
    };

    API.post
      .mockRejectedValueOnce({ response: { data: { message: "Temporary gateway timeout" } } })
      .mockResolvedValueOnce({ data: { orderId: "rzp_order_retry_2", amount: 500 } });

    await renderCartAndTriggerCheckout();

    expect(await screen.findByText(/Temporary gateway timeout/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

    const retryBtn = screen.getByRole("button", { name: /Confirm & Pay/i });
    expect(retryBtn).toBeEnabled();

    fireEvent.click(retryBtn);
    fireEvent.click(screen.getByRole("button", { name: /Yes, Pay Now/i }));

    await waitFor(() => expect(API.post).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockOpen).toHaveBeenCalledTimes(1));
    expect(initializedOptions.order_id).toBe("rzp_order_retry_2");
    expect(API.post).not.toHaveBeenCalledWith("/orders/place", expect.anything(), expect.anything());
  });
});

test("public/_headers defines safe Netlify HTTP security headers", () => {
  const headersContent = fs.readFileSync(path.join(process.cwd(), "public/_headers"), "utf8");
  expect(headersContent).toMatch(/X-Frame-Options:\s*SAMEORIGIN/);
  expect(headersContent).toMatch(/X-Content-Type-Options:\s*nosniff/);
  expect(headersContent).toMatch(/Referrer-Policy:\s*strict-origin-when-cross-origin/);
  expect(headersContent).toMatch(/Strict-Transport-Security:\s*max-age=31536000\b/);
  expect(headersContent).not.toMatch(/includeSubDomains/i);
  expect(headersContent).toMatch(/Content-Security-Policy-Report-Only:/);
  expect(headersContent).not.toMatch(/^\s*Content-Security-Policy:/m);
  expect(headersContent).toMatch(/https:\/\/checkout\.razorpay\.com/);
  expect(headersContent).toMatch(/https:\/\/api\.cloudinary\.com/);
  expect(headersContent).toMatch(/https:\/\/api\.emailjs\.com/);
  expect(headersContent).toMatch(/https:\/\/fonts\.googleapis\.com/);
  expect(headersContent).toMatch(/https:\/\/fonts\.gstatic\.com/);
  expect(headersContent).toMatch(/https:\/\/www\.google\.com\/recaptcha\//);
  expect(headersContent).toMatch(/https:\/\/www\.gstatic\.com\/recaptcha\//);
  expect(headersContent).toMatch(/https:\/\/recaptcha\.google\.com\/recaptcha\//);
});
