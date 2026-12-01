const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");
const { handler } = require("../netlify/functions/send-email");

describe("Netlify send-email function security", () => {
  test("handles CORS preflight for store domain and rejects unauthorized origin fallback cleanly", async () => {
    const res = await handler({
      httpMethod: "OPTIONS",
      headers: { origin: "https://www.srigayathrireligious.com" },
    });
    assert.equal(res.statusCode, 204);
    assert.equal(res.headers["Access-Control-Allow-Origin"], "https://www.srigayathrireligious.com");

    const evilRes = await handler({
      httpMethod: "OPTIONS",
      headers: { origin: "https://evil.example.com" },
    });
    assert.equal(evilRes.headers["Access-Control-Allow-Origin"], "https://sri-gayathri-fancy-religious.netlify.app");
  });

  test("rejects missing or invalid EMAIL_API_SECRET with 403", async () => {
    process.env.EMAIL_API_SECRET = "correct-test-secret";
    const res = await handler({
      httpMethod: "POST",
      headers: {},
      body: JSON.stringify({ to: "a@example.com", subject: "Hi", html: "<p>Hi</p>", secret: "wrong" }),
    });
    assert.equal(res.statusCode, 403);
  });

  test("rejects invalid JSON, multi-recipient injection, and CRLF header injection", async () => {
    process.env.EMAIL_API_SECRET = "correct-test-secret";
    const badJson = await handler({ httpMethod: "POST", headers: {}, body: "{bad" });
    assert.equal(badJson.statusCode, 400);

    const multiTo = await handler({
      httpMethod: "POST",
      headers: {},
      body: JSON.stringify({
        to: "a@example.com, victim@example.com",
        subject: "Hi",
        html: "<p>Hi</p>",
        secret: "correct-test-secret",
      }),
    });
    assert.equal(multiTo.statusCode, 400);

    const crlfSubj = await handler({
      httpMethod: "POST",
      headers: {},
      body: JSON.stringify({
        to: "a@example.com",
        subject: "Hi\r\nBcc: attacker@evil.com",
        html: "<p>Hi</p>",
        secret: "correct-test-secret",
      }),
    });
    assert.equal(crlfSubj.statusCode, 400);
  });

  test("sends email via mocked nodemailer transport on valid request with Gmail defaults", async () => {
    process.env.EMAIL_API_SECRET = "correct-test-secret";
    process.env.EMAIL_USER = "store@example.com";
    process.env.EMAIL_PASS = "mock-app-pass";
    delete process.env.EMAIL_HOST;
    delete process.env.EMAIL_PORT;
    delete process.env.EMAIL_FROM;

    const transportConfigs = [];
    const calls = [];
    const origCreateTransport = nodemailer.createTransport;
    nodemailer.createTransport = (cfg) => {
      transportConfigs.push(cfg);
      return {
        sendMail: async (mail) => {
          calls.push(mail);
          return { messageId: "mock-id" };
        },
      };
    };

    try {
      const res = await handler({
        httpMethod: "POST",
        headers: { origin: "https://srigayathrireligious.com" },
        body: JSON.stringify({
          to: "customer@example.com",
          subject: "Order Receipt #123456",
          html: "<p>Thank you</p>",
          secret: "correct-test-secret",
        }),
      });
      assert.equal(res.statusCode, 200);
      assert.equal(transportConfigs[0].host, "smtp.gmail.com");
      assert.equal(transportConfigs[0].port, 587);
      assert.equal(transportConfigs[0].secure, false);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].to, "customer@example.com");
      assert.equal(calls[0].from, "Sri Gayathri Religious <store@example.com>");
    } finally {
      nodemailer.createTransport = origCreateTransport;
    }
  });

  test("supports Mailtrap EMAIL_HOST, EMAIL_PORT, EMAIL_FROM overrides and safe failure handling", async () => {
    process.env.EMAIL_API_SECRET = "correct-test-secret";
    process.env.EMAIL_USER = "mailtrap_user_id";
    process.env.EMAIL_PASS = "mailtrap_mock_pass";
    process.env.EMAIL_HOST = "sandbox.smtp.mailtrap.io";
    process.env.EMAIL_PORT = "2525";
    process.env.EMAIL_FROM = "staging@example.com";

    const transportConfigs = [];
    const calls = [];
    const origCreateTransport = nodemailer.createTransport;
    nodemailer.createTransport = (cfg) => {
      transportConfigs.push(cfg);
      return {
        sendMail: async (mail) => {
          calls.push(mail);
          return { messageId: "mock-mailtrap-id" };
        },
      };
    };

    try {
      const res = await handler({
        httpMethod: "POST",
        headers: {},
        body: JSON.stringify({
          to: "staging-tester@example.com",
          subject: "Staging Verification",
          html: "<p>Verify</p>",
          secret: "correct-test-secret",
        }),
      });
      assert.equal(res.statusCode, 200);
      assert.equal(transportConfigs[0].host, "sandbox.smtp.mailtrap.io");
      assert.equal(transportConfigs[0].port, 2525);
      assert.equal(transportConfigs[0].secure, false);
      assert.equal(calls[0].from, "Sri Gayathri Religious <staging@example.com>");

      // Invalid EMAIL_PORT returns 500 safely without calling SMTP
      process.env.EMAIL_PORT = "not-a-port";
      const badPortRes = await handler({
        httpMethod: "POST",
        headers: {},
        body: JSON.stringify({
          to: "staging-tester@example.com",
          subject: "Staging Verification",
          html: "<p>Verify</p>",
          secret: "correct-test-secret",
        }),
      });
      assert.equal(badPortRes.statusCode, 500);
    } finally {
      nodemailer.createTransport = origCreateTransport;
      delete process.env.EMAIL_HOST;
      delete process.env.EMAIL_PORT;
      delete process.env.EMAIL_FROM;
    }
  });
});
