import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import emailjs from "@emailjs/browser";
import Contact, {
  CONTACT_LIMITS,
  CONTACT_COOLDOWN_MS,
  CONTACT_MAX_SUBMISSIONS,
  CONTACT_STORAGE_KEY,
} from "./pages/Contact";
import { ModalProvider } from "./context/ModalContext";

jest.mock("@emailjs/browser", () => ({
  __esModule: true,
  default: {
    send: jest.fn(),
  },
}));

let recaptchaRenderOptions = null;
const mockGrecaptchaReset = jest.fn();
const mockGrecaptchaRender = jest.fn();

const renderContact = () =>
  render(
    <ModalProvider>
      <Contact />
    </ModalProvider>
  );

const fillValidFields = () => {
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "  Devotee Name  " } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "  devotee@example.com  " },
  });
  fireEvent.change(screen.getByPlaceholderText(/Type your message/i), {
    target: { value: "  Please share bulk rosary details.  " },
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  recaptchaRenderOptions = null;
  mockGrecaptchaRender.mockImplementation((container, options) => {
    recaptchaRenderOptions = options;
    return 42;
  });
  process.env.REACT_APP_RECAPTCHA_SITE_KEY = "mock-public-recaptcha-site-key";
  window.grecaptcha = {
    ready: (cb) => cb(),
    render: mockGrecaptchaRender,
    reset: mockGrecaptchaReset,
  };
  emailjs.send.mockResolvedValue({ status: 200, text: "OK" });
});

afterEach(() => {
  delete process.env.REACT_APP_RECAPTCHA_SITE_KEY;
  delete window.grecaptcha;
});

test("Contact form enforces maxLength attributes and renders reCAPTCHA using REACT_APP_RECAPTCHA_SITE_KEY", async () => {
  renderContact();
  expect(screen.getByPlaceholderText(/Enter Your Full Name/i)).toHaveAttribute(
    "maxLength",
    String(CONTACT_LIMITS.nameMax)
  );
  expect(screen.getByPlaceholderText(/Enter Your Email Address/i)).toHaveAttribute(
    "maxLength",
    String(CONTACT_LIMITS.emailMax)
  );
  expect(screen.getByPlaceholderText(/Type your message/i)).toHaveAttribute(
    "maxLength",
    String(CONTACT_LIMITS.messageMax)
  );

  await waitFor(() => expect(mockGrecaptchaRender).toHaveBeenCalledTimes(1));
  expect(mockGrecaptchaRender).toHaveBeenCalledWith(
    expect.any(HTMLElement),
    expect.objectContaining({ sitekey: "mock-public-recaptcha-site-key" })
  );
});

test("Contact form rejects invalid email, header-injection characters, and overly short/long inputs", async () => {
  renderContact();

  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "A" } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "valid@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Type your message/i), {
    target: { value: "This message is long enough." },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please enter your name/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "Devotee Name" } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "a@b.com,c@d.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please enter a valid email address\./i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "devotee@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Type your message/i), {
    target: { value: "x".repeat(CONTACT_LIMITS.messageMax + 5) },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please enter a message between 10 and 2000 characters\./i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();
});

test("Contact form blocks automated bots filling the honeypot field without calling EmailJS", async () => {
  renderContact();

  const trapInput = screen.getByLabelText(/Leave this field empty/i);
  fireEvent.change(trapInput, { target: { value: "https://spam-bot.example.com" } });
  fillValidFields();

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Message Sent!/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();
});

test("Contact form prevents submission when CAPTCHA is unchecked or expired or site key is missing", async () => {
  renderContact();
  await waitFor(() => expect(recaptchaRenderOptions).not.toBeNull());

  fillValidFields();
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

  expect(await screen.findByText(/Please complete the "I'm not a robot" CAPTCHA verification/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

  // Verify CAPTCHA then expire it before submit
  act(() => {
    recaptchaRenderOptions.callback("mock-captcha-token-1");
  });
  act(() => {
    recaptchaRenderOptions["expired-callback"]();
  });

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please complete the "I'm not a robot" CAPTCHA verification/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();
});

test("Contact form enforces cooldown and rate limits, and submits g-recaptcha-response then resets CAPTCHA", async () => {
  const now = Date.now();
  localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify([now - 5000]));

  renderContact();
  await waitFor(() => expect(recaptchaRenderOptions).not.toBeNull());

  fillValidFields();
  act(() => {
    recaptchaRenderOptions.callback("mock-captcha-token-valid");
  });

  // 1. Blocked by 60s cooldown
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please wait at least 60 seconds/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

  // 2. Blocked by 15m burst limit
  const older = Array.from(
    { length: CONTACT_MAX_SUBMISSIONS },
    (_, i) => now - (CONTACT_COOLDOWN_MS + 10000) * (i + 1)
  ).reverse();
  localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(older));

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Too many inquiries sent recently/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  // 3. Clean valid submission passes g-recaptcha-response and resets CAPTCHA
  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));
  localStorage.clear();

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

  await waitFor(() => expect(emailjs.send).toHaveBeenCalledTimes(1));
  expect(emailjs.send).toHaveBeenCalledWith(
    expect.any(String),
    expect.any(String),
    {
      from_name: "Devotee Name",
      from_email: "devotee@example.com",
      message: "Please share bulk rosary details.",
      "g-recaptcha-response": "mock-captcha-token-valid",
    },
    expect.any(String)
  );
  await waitFor(() => expect(mockGrecaptchaReset).toHaveBeenCalledWith(42));
  expect(await screen.findByText(/Message Sent!/i)).toBeInTheDocument();

  // Token was cleared by reset, so a subsequent submit without re-checking CAPTCHA is blocked
  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));
  localStorage.clear();
  fillValidFields();
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please complete the "I'm not a robot" CAPTCHA verification/i)).toBeInTheDocument();
  expect(emailjs.send).toHaveBeenCalledTimes(1);
});

test("Contact form resets CAPTCHA and avoids setting cooldown when EmailJS request fails", async () => {
  emailjs.send.mockRejectedValueOnce(new Error("EmailJS network error"));

  renderContact();
  await waitFor(() => expect(recaptchaRenderOptions).not.toBeNull());

  fillValidFields();
  act(() => {
    recaptchaRenderOptions.callback("mock-captcha-token-fail");
  });

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

  expect(await screen.findByText(/Failed to send your message\./i)).toBeInTheDocument();
  expect(mockGrecaptchaReset).toHaveBeenCalledWith(42);
  expect(localStorage.getItem(CONTACT_STORAGE_KEY)).toBeNull();

  // Token was invalidated on failure, requiring user to re-check CAPTCHA before retry
  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please complete the "I'm not a robot" CAPTCHA verification/i)).toBeInTheDocument();
  expect(emailjs.send).toHaveBeenCalledTimes(1);
});

test("Contact form shows configuration warning when REACT_APP_RECAPTCHA_SITE_KEY is missing", async () => {
  delete process.env.REACT_APP_RECAPTCHA_SITE_KEY;
  renderContact();

  expect(screen.getByRole("status")).toHaveTextContent(/CAPTCHA verification is not configured/i);
  fillValidFields();
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

  expect(await screen.findByText(/Contact form CAPTCHA is not configured/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();
});
