import React, { useEffect, useRef } from "react";

const RECAPTCHA_SCRIPT_SRC = "https://www.google.com/recaptcha/api.js?render=explicit";
let recaptchaScriptPromise = null;

const loadRecaptchaScript = () => {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  if (window.grecaptcha && (typeof window.grecaptcha.render === "function" || typeof window.grecaptcha.ready === "function")) {
    return Promise.resolve();
  }
  if (recaptchaScriptPromise) {
    return recaptchaScriptPromise;
  }

  recaptchaScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src^="https://www.google.com/recaptcha/api.js"]');
    if (existing) {
      if (window.grecaptcha && (typeof window.grecaptcha.render === "function" || typeof window.grecaptcha.ready === "function")) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => {
        recaptchaScriptPromise = null;
        reject(new Error("Failed to load Google reCAPTCHA script"));
      }, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = RECAPTCHA_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      recaptchaScriptPromise = null;
      reject(new Error("Failed to load Google reCAPTCHA script"));
    };
    document.head.appendChild(script);
  });

  return recaptchaScriptPromise;
};

/**
 * Visible Google reCAPTCHA v2 checkbox widget rendered via the explicit grecaptcha API.
 */
const ReCaptchaCheckbox = ({ siteKey, onVerify, onExpire, onError, resetTrigger = 0 }) => {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);
  const onErrorRef = useRef(onError);

  onVerifyRef.current = onVerify;
  onExpireRef.current = onExpire;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!siteKey) return undefined;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.grecaptcha || typeof window.grecaptcha.render !== "function") {
        return;
      }
      if (widgetIdRef.current !== null) {
        return;
      }
      containerRef.current.innerHTML = "";
      widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token) => onVerifyRef.current?.(token),
        "expired-callback": () => onExpireRef.current?.(),
        "error-callback": () => onErrorRef.current?.(),
      });
    };

    loadRecaptchaScript()
      .then(() => {
        if (cancelled) return;
        if (window.grecaptcha && typeof window.grecaptcha.ready === "function") {
          window.grecaptcha.ready(renderWidget);
        } else {
          renderWidget();
        }
      })
      .catch(() => {
        if (!cancelled) onErrorRef.current?.();
      });

    return () => {
      cancelled = true;
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetTrigger > 0 && widgetIdRef.current !== null && window.grecaptcha && typeof window.grecaptcha.reset === "function") {
      try {
        window.grecaptcha.reset(widgetIdRef.current);
      } catch {
        // Ignore widget reset failures during teardown.
      }
    }
  }, [resetTrigger]);

  if (!siteKey) {
    return (
      <p role="status" style={{ fontSize: "13px", color: "#9a3412", margin: "4px 0" }}>
        CAPTCHA verification is not configured for this environment.
      </p>
    );
  }

  return (
    <div style={{ margin: "4px 0" }}>
      <div ref={containerRef} data-testid="recaptcha-widget" />
    </div>
  );
};

export default ReCaptchaCheckbox;
