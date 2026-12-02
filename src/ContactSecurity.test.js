import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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

const renderContact = () =>
  render(
    <ModalProvider>
      <Contact />
    </ModalProvider>
  );

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  emailjs.send.mockResolvedValue({ status: 200, text: "OK" });
});

test("Contact form enforces maxLength attributes on all user inputs", () => {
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
});

test("Contact form rejects invalid email, header-injection characters, and overly short/long inputs", async () => {
  renderContact();

  // Invalid name (too short)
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

  // Invalid email (multiple recipients / injection)
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "Devotee Name" } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "a@b.com,c@d.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please enter a valid email address\./i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

  // Excessively long message (> 2000 chars)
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
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "Bot User" } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "bot@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Type your message/i), {
    target: { value: "Automated spam inquiry payload." },
  });

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Message Sent!/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();
});

test("Contact form enforces submission cooldown and window rate limits", async () => {
  // 1. Cooldown check: recent submission 5 seconds ago
  const now = Date.now();
  localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify([now - 5000]));

  renderContact();
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "Devotee Name" } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "devotee@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Type your message/i), {
    target: { value: "Inquiry about rosary bulk order pricing." },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Please wait at least 60 seconds/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));

  // 2. Burst cap check: 3 older submissions within 15 minutes (past 60s cooldown)
  const older = Array.from(
    { length: CONTACT_MAX_SUBMISSIONS },
    (_, i) => now - (CONTACT_COOLDOWN_MS + 10000) * (i + 1)
  ).reverse();
  localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(older));

  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
  expect(await screen.findByText(/Too many inquiries sent recently/i)).toBeInTheDocument();
  expect(emailjs.send).not.toHaveBeenCalled();

  // 3. Clean submission succeeds and trims fields
  fireEvent.click(screen.getByRole("button", { name: /^OK$/i }));
  localStorage.clear();
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Full Name/i), { target: { value: "  Devotee Name  " } });
  fireEvent.change(screen.getByPlaceholderText(/Enter Your Email Address/i), {
    target: { value: "  devotee@example.com  " },
  });
  fireEvent.change(screen.getByPlaceholderText(/Type your message/i), {
    target: { value: "  Please share bulk rosary details.  " },
  });
  fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

  await waitFor(() => expect(emailjs.send).toHaveBeenCalledTimes(1));
  expect(emailjs.send).toHaveBeenCalledWith(
    expect.any(String),
    expect.any(String),
    {
      from_name: "Devotee Name",
      from_email: "devotee@example.com",
      message: "Please share bulk rosary details.",
    },
    expect.any(String)
  );
});
