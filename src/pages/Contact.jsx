// src/pages/Contact.jsx
import React, { useState, useContext, useRef } from "react";
import { ModalContext } from "../context/ModalContext";
import ReCaptchaCheckbox from "../components/ReCaptchaCheckbox";
import { STORE_FULL_NAME } from "../utils/productHelpers";
import { BrandCrestFull } from "../components/BrandCrest";
import { MapPinIcon, PhoneIcon, MailIcon } from "../components/Icons";
import "../styles/AboutContact.css";
import emailjs from "@emailjs/browser";

export const CONTACT_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  emailMax: 254,
  messageMin: 10,
  messageMax: 2000,
};

export const CONTACT_COOLDOWN_MS = 60 * 1000;
export const CONTACT_WINDOW_MS = 15 * 60 * 1000;
export const CONTACT_MAX_SUBMISSIONS = 3;
export const CONTACT_STORAGE_KEY = "contact_submit_timestamps";

const EMAILJS_SERVICE_ID = process.env.REACT_APP_EMAILJS_SERVICE_ID?.trim() || "service_cl5hd1o";
const EMAILJS_TEMPLATE_ID = process.env.REACT_APP_EMAILJS_TEMPLATE_ID?.trim() || "template_ip6lsba";
const EMAILJS_PUBLIC_KEY = process.env.REACT_APP_EMAILJS_PUBLIC_KEY?.trim() || "x4iB2upm4eKk0uIAR";

const getRecaptchaSiteKey = () => process.env.REACT_APP_RECAPTCHA_SITE_KEY?.trim() || "";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateContactInput = ({ name, email, message }) => {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim() : "";
  const cleanMessage = typeof message === "string" ? message.trim() : "";

  if (/[\r\n]/.test(cleanName) || cleanName.length < CONTACT_LIMITS.nameMin || cleanName.length > CONTACT_LIMITS.nameMax) {
    return `Please enter your name (${CONTACT_LIMITS.nameMin}–${CONTACT_LIMITS.nameMax} characters).`;
  }
  if (
    !cleanEmail ||
    cleanEmail.length > CONTACT_LIMITS.emailMax ||
    /[\r\n,;]/.test(cleanEmail) ||
    !EMAIL_PATTERN.test(cleanEmail)
  ) {
    return "Please enter a valid email address.";
  }
  if (cleanMessage.length < CONTACT_LIMITS.messageMin || cleanMessage.length > CONTACT_LIMITS.messageMax) {
    return `Please enter a message between ${CONTACT_LIMITS.messageMin} and ${CONTACT_LIMITS.messageMax} characters.`;
  }
  return null;
};

const readSubmissionHistory = (now) => {
  try {
    const raw = localStorage.getItem(CONTACT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((ts) => Number.isFinite(ts) && ts <= now && now - ts < CONTACT_WINDOW_MS);
  } catch {
    return [];
  }
};

const recordSubmission = (now) => {
  try {
    const updated = [...readSubmissionHistory(now), now];
    localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors cleanly.
  }
};

const Contact = () => {
  const { showAlert } = useContext(ModalContext);

  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [honeypot, setHoneypot] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetTrigger, setCaptchaResetTrigger] = useState(0);
  const [sending, setSending] = useState(false);
  const inFlightRef = useRef(false);
  const recaptchaSiteKey = getRecaptchaSiteKey();

  const resetCaptcha = () => {
    setCaptchaToken("");
    setCaptchaResetTrigger((n) => n + 1);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inFlightRef.current || sending) return;

    // Silent drop for automated bots filling the hidden honeypot field.
    if (honeypot.trim()) {
      setForm({ name: "", email: "", message: "" });
      setHoneypot("");
      resetCaptcha();
      showAlert({
        title: "Message Sent!",
        message: "Thank you for reaching out! We have successfully received your inquiry and will get back to you shortly.",
        type: "success",
      });
      return;
    }

    const validationError = validateContactInput(form);
    if (validationError) {
      showAlert({
        title: "Invalid Input",
        message: validationError,
        type: "error",
      });
      return;
    }

    const now = Date.now();
    const recent = readSubmissionHistory(now);
    const latest = recent.length > 0 ? recent[recent.length - 1] : 0;
    if (latest && now - latest < CONTACT_COOLDOWN_MS) {
      showAlert({
        title: "Please Wait",
        message: "Please wait at least 60 seconds before sending another inquiry.",
        type: "warning",
      });
      return;
    }
    if (recent.length >= CONTACT_MAX_SUBMISSIONS) {
      showAlert({
        title: "Limit Reached",
        message: "Too many inquiries sent recently. Please try again later or reach us directly via WhatsApp.",
        type: "warning",
      });
      return;
    }

    if (!recaptchaSiteKey) {
      showAlert({
        title: "Security Verification Unavailable",
        message: "Contact form CAPTCHA is not configured. Please reach us directly via WhatsApp or phone.",
        type: "error",
      });
      return;
    }

    if (!captchaToken) {
      showAlert({
        title: "Verification Required",
        message: "Please complete the \"I'm not a robot\" CAPTCHA verification before sending your message.",
        type: "warning",
      });
      return;
    }

    inFlightRef.current = true;
    setSending(true);

    const templateParams = {
      from_name: form.name.trim(),
      from_email: form.email.trim(),
      message: form.message.trim(),
      "g-recaptcha-response": captchaToken,
    };

    emailjs
      .send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        templateParams,
        EMAILJS_PUBLIC_KEY
      )
      .then(
        () => {
          inFlightRef.current = false;
          setSending(false);
          recordSubmission(Date.now());
          resetCaptcha();
          showAlert({
            title: "Message Sent!",
            message: "Thank you for reaching out! We have successfully received your inquiry and will get back to you shortly.",
            type: "success"
          });
          setForm({ name: "", email: "", message: "" });
        },
        (error) => {
          console.error("EmailJS Error:", error);
          inFlightRef.current = false;
          setSending(false);
          resetCaptcha();
          showAlert({
            title: "Send Failed",
            message: "Failed to send your message. Please check your internet connection or reach us directly via WhatsApp / Phone Call.",
            type: "error"
          });
        }
      );
  };

  return (
    <div className="contact-page-wrapper">
      
      {/* HEADER SECTION */}
      <section className="about-hero">
        <div className="about-hero-overlay">
          <BrandCrestFull className="about-hero-crest" />
          <h1 className="about-hero-title">Contact Our Team</h1>
          <p className="about-hero-subtitle">
            Have queries about bulk orders, product customization, or store pick-up? We are here to help.
          </p>
        </div>
      </section>

      <div className="about-content-container">
        <div className="contact-grid-row">
          
          {/* LEFT COLUMN: DIRECT CONTACT DETAILS */}
          <div className="about-card contact-details-panel">
            <h2 className="about-section-title">
              <MapPinIcon size={20} className="inline-gold-icon" /> Store Location
            </h2>
            <p>
              <strong>{STORE_FULL_NAME}</strong> <br />
              No.02, Annai Shopping Centre (North), Beach Road, <br />
              Velankanni, Nagapattinam, Tamil Nadu, India.
            </p>
            <p>
              <a
                href="https://maps.app.goo.gl/bDBFWkCmTeJLGbXz9"
                target="_blank"
                rel="noopener noreferrer"
                className="styled-link"
              >
                <MapPinIcon size={15} /> Get Directions on Google Maps
              </a>
            </p>

            <hr className="divider-line" />

            <h2 className="about-section-title">
              <PhoneIcon size={20} className="inline-gold-icon" /> Connect Directly
            </h2>
            <p className="contact-item-row">
              <strong>WhatsApp &amp; Calls:</strong>{" "}
              <a href="https://wa.me/919842004217" target="_blank" rel="noopener noreferrer">
                +91 9842004217
              </a>
            </p>
            <p className="contact-item-row">
              <strong>Phone Support:</strong>{" "}
              <a href="tel:+919597580853">
                +91 9597580853
              </a>
            </p>
            <p className="contact-item-row">
              <strong>Instagram Handle:</strong>{" "}
              <a href="https://instagram.com/sri_gayathri_religious" target="_blank" rel="noopener noreferrer">
                @sri_gayathri_religious
              </a>
            </p>
          </div>

          {/* RIGHT COLUMN: INQUIRY FORM */}
          <div className="about-card contact-form-panel">
            <h2 className="about-section-title">
              <MailIcon size={20} className="inline-gold-icon" /> Send an Inquiry
            </h2>
            <p>Fill out the form below and our store staff will reply by email.</p>

            <form onSubmit={handleSubmit} className="contact-form" noValidate>
              <div
                aria-hidden="true"
                style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px", overflow: "hidden" }}
              >
                <label htmlFor="contact-website-trap">Leave this field empty</label>
                <input
                  id="contact-website-trap"
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <label htmlFor="contact-name" className="contact-field-label">Full Name</label>
              <input
                id="contact-name"
                type="text"
                placeholder="Enter Your Full Name"
                value={form.name}
                maxLength={CONTACT_LIMITS.nameMax}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />

              <label htmlFor="contact-email" className="contact-field-label">Email Address</label>
              <input
                id="contact-email"
                type="email"
                placeholder="Enter Your Email Address"
                value={form.email}
                maxLength={CONTACT_LIMITS.emailMax}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />

              <label htmlFor="contact-message" className="contact-field-label">Message</label>
              <textarea
                id="contact-message"
                rows="5"
                placeholder="Type your message, query, or bulk request details here..."
                value={form.message}
                maxLength={CONTACT_LIMITS.messageMax}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                required
              ></textarea>
              <small className="contact-char-counter">
                {form.message.length}/{CONTACT_LIMITS.messageMax}
              </small>

              <div className="recaptcha-fit-wrapper">
                <ReCaptchaCheckbox
                  siteKey={recaptchaSiteKey}
                  resetTrigger={captchaResetTrigger}
                  onVerify={(token) => setCaptchaToken(token || "")}
                  onExpire={() => setCaptchaToken("")}
                  onError={() => {
                    setCaptchaToken("");
                    showAlert({
                      title: "CAPTCHA Error",
                      message: "Unable to load CAPTCHA verification. Please refresh the page and try again.",
                      type: "error",
                    });
                  }}
                />
              </div>

              <button type="submit" className="submit-btn" disabled={sending}>
                {sending ? "Sending message..." : "Send Message"}
              </button>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Contact;
