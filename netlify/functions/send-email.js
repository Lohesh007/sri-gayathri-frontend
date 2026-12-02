const nodemailer = require("nodemailer");
const crypto = require("crypto");

const ALLOWED_ORIGINS = new Set([
  "https://www.srigayathrireligious.com",
  "https://srigayathrireligious.com",
  "https://sri-gayathri-fancy-religious.netlify.app",
]);

exports.handler = async (event) => {
  const reqOrigin = event.headers?.origin || event.headers?.Origin;
  const corsOrigin = ALLOWED_ORIGINS.has(reqOrigin)
    ? reqOrigin
    : "https://sri-gayathri-fancy-religious.netlify.app";

  const headers = {
    "Access-Control-Allow-Origin": corsOrigin,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method Not Allowed" }) };

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON payload" }) };
  }

  try {
    const { to, subject, html, secret } = payload || {};
    const apiSecret = process.env.EMAIL_API_SECRET;
    if (!apiSecret || typeof secret !== "string" || !secret) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden" }) };
    }
    const supplied = Buffer.from(secret, "utf8");
    const expected = Buffer.from(apiSecret, "utf8");
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden" }) };
    }

    const cleanTo = typeof to === "string" ? to.trim() : "";
    const cleanSubject = typeof subject === "string" ? subject.trim() : "";
    if (
      !cleanTo ||
      cleanTo.length > 254 ||
      /[\r\n,;]/.test(cleanTo) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo) ||
      !cleanSubject ||
      cleanSubject.length > 200 ||
      /[\r\n]/.test(cleanSubject) ||
      typeof html !== "string" ||
      !html ||
      html.length > 100000
    ) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid email payload" }) };
    }
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    if (!emailUser || !emailPass) return { statusCode: 500, headers, body: JSON.stringify({ error: "Email service is not configured" }) };

    const emailHost = (process.env.EMAIL_HOST || "").trim() || "smtp.gmail.com";
    const rawPort = (process.env.EMAIL_PORT || "").trim();
    const emailPort = rawPort ? Number(rawPort) : 587;
    if (!Number.isInteger(emailPort) || emailPort < 1 || emailPort > 65535) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: "Email service is not configured" }) };
    }
    const configuredFrom = (process.env.EMAIL_FROM || "").trim();
    const fromAddress = configuredFrom || (emailUser.includes("@") ? emailUser : "noreply@srigayathri-staging.local");

    const transporter = nodemailer.createTransport({
      host: emailHost,
      port: emailPort,
      secure: emailPort === 465,
      auth: { user: emailUser, pass: emailPass },
    });
    await transporter.sendMail({
      from: `Sri Gayathri Religious <${fromAddress}>`,
      to: cleanTo,
      subject: cleanSubject,
      html,
    });
    return { statusCode: 200, headers, body: JSON.stringify({ message: "Email sent successfully" }) };
  } catch (err) {
    console.error("Netlify email function failed:", err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Email delivery failed" }) };
  }
};
