import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import API from "./api";
import { AuthContext } from "./context/AuthContext";
import { ModalProvider } from "./context/ModalContext";
import Orders from "./pages/Orders";
import AdminOrders from "./pages/AdminOrders";

const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: "/", search: "" }),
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

const renderWithAuth = (ui, authValue) =>
  render(
    <AuthContext.Provider value={authValue}>
      <ModalProvider>{ui}</ModalProvider>
    </AuthContext.Provider>
  );

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  API.get.mockResolvedValue({ data: [] });
});

test("Customer Orders displays initiated, processing, completed, and customer-friendly failed refund states without leaking internal errors", async () => {
  sessionStorage.setItem("token", "cust-token");
  const now = new Date().toISOString();

  API.get.mockResolvedValueOnce({
    data: [
      {
        _id: "65f000000000000000000001",
        status: "Cancelled",
        refundStatus: "pending",
        refundId: "rfnd_init_1",
        refundAmount: 250,
        refundInitiatedAt: now,
        totalAmount: 250,
        createdAt: now,
        customerName: "Devotee",
        mobile: "9876543210",
        address: "Velankanni",
        items: [],
      },
      {
        _id: "65f000000000000000000002",
        status: "Cancelled",
        refundStatus: "processing",
        refundId: "rfnd_proc_2",
        refundAmount: 400,
        refundInitiatedAt: now,
        totalAmount: 400,
        createdAt: now,
        customerName: "Devotee",
        mobile: "9876543210",
        address: "Velankanni",
        items: [],
      },
      {
        _id: "65f000000000000000000003",
        status: "Cancelled",
        refundStatus: "processed",
        refundId: "rfnd_done_3",
        refundAmount: 300,
        refundProcessedAt: now,
        totalAmount: 500,
        createdAt: now,
        customerName: "Devotee",
        mobile: "9876543210",
        address: "Velankanni",
        items: [],
      },
      {
        _id: "65f000000000000000000004",
        status: "Cancelled",
        refundStatus: "failed",
        refundId: "rfnd_fail_4",
        refundAmount: 600,
        refundFailedAt: now,
        refundFailureReason: "SECRET_INTERNAL_GATEWAY_STACK_TRACE",
        totalAmount: 600,
        createdAt: now,
        customerName: "Devotee",
        mobile: "9876543210",
        address: "Velankanni",
        items: [],
      },
    ],
  });

  renderWithAuth(<Orders />, {
    user: { username: "Devotee", isAdmin: false },
    authLoaded: true,
  });

  expect(await screen.findByText("Refund Initiated")).toBeInTheDocument();
  expect(screen.getByText("Refund Processing")).toBeInTheDocument();
  expect(screen.getByText("Refund Completed")).toBeInTheDocument();
  expect(screen.getByText("Refund Failed")).toBeInTheDocument();

  expect(screen.getByText(/rfnd_done_3/)).toBeInTheDocument();
  expect(screen.getByText(/partial refund for ₹500 order/i)).toBeInTheDocument();
  expect(screen.getByText(/We could not complete your refund automatically/i)).toBeInTheDocument();
  expect(screen.queryByText(/SECRET_INTERNAL_GATEWAY_STACK_TRACE/)).not.toBeInTheDocument();
});

test("AdminOrders displays refund details, manual attention failure warning, and initiates partial refund safely", async () => {
  const now = new Date().toISOString();
  const initialOrders = [
    {
      _id: "65f111111111111111111111",
      status: "Cancelled",
      refundStatus: "failed",
      refundId: "rfnd_adm_fail_1",
      refundAmount: 500,
      refundFailedAt: now,
      refundFailureReason: "BAD_REQUEST_ERROR: Acquirer rejected",
      refundNotificationNeedsAttention: true,
      razorpayPaymentId: "pay_adm_1",
      totalAmount: 500,
      createdAt: now,
      customerName: "Anand",
      mobile: "9111122222",
      address: "Nagapattinam",
      items: [],
      refunds: [{ refundId: "rfnd_adm_fail_1", amount: 500, status: "failed", initiatedAt: now }],
    },
  ];

  API.get.mockResolvedValueOnce({ data: initialOrders });
  API.post.mockResolvedValueOnce({
    data: {
      message: "Refund initiated successfully",
      order: {
        ...initialOrders[0],
        refundStatus: "processing",
        refundId: "rfnd_retry_250",
        refundAmount: 250,
        refundInitiatedAt: now,
        refundNotificationNeedsAttention: false,
        refundFailureReason: undefined,
        refunds: [
          ...initialOrders[0].refunds,
          { refundId: "rfnd_retry_250", amount: 250, status: "processing", initiatedAt: now },
        ],
      },
    },
  });

  renderWithAuth(<AdminOrders />, {
    user: { username: "Admin", isAdmin: true },
    authLoaded: true,
  });

  expect(await screen.findByText(/rfnd_adm_fail_1/)).toBeInTheDocument();
  expect(screen.getByText(/Manual Attention Required/i)).toBeInTheDocument();
  expect(screen.getByText(/BAD_REQUEST_ERROR: Acquirer rejected/i)).toBeInTheDocument();

  // Open Issue Refund modal for partial ₹250 retry
  fireEvent.click(screen.getByRole("button", { name: /Issue Refund/i }));
  const amountInput = screen.getByLabelText(/Refund Amount \(INR\)/i);
  fireEvent.change(amountInput, { target: { value: "250" } });

  const reasonInput = screen.getByLabelText(/Reason \/ Note/i);
  fireEvent.change(reasonInput, { target: { value: "Partial refund retry" } });

  fireEvent.click(screen.getByRole("button", { name: /Confirm Refund/i }));

  await waitFor(() =>
    expect(API.post).toHaveBeenCalledWith("/payment/refund/65f111111111111111111111", {
      amount: 250,
      reason: "Partial refund retry",
    })
  );

  expect(await screen.findByText(/rfnd_retry_250/)).toBeInTheDocument();
  expect(screen.queryByText(/Manual Attention Required/i)).not.toBeInTheDocument();
});
