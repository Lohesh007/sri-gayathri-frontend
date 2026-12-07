import React from "react";
import { CheckCircleIcon } from "./Icons";

export const evaluatePassword = (password = "") => {
  const criteria = {
    length: password.length >= 8,
    number: /\d/.test(password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  let score = 0;
  if (criteria.length) score++;
  if (criteria.number) score++;
  if (criteria.special) score++;

  let strength = { label: "", className: "", score: 0 };
  if (password) {
    if (score <= 1) {
      strength = { label: "Weak", className: "strength-weak", score };
    } else if (score === 2) {
      strength = { label: "Medium", className: "strength-medium", score };
    } else {
      strength = { label: "Strong", className: "strength-strong", score };
    }
  }

  return { criteria, strength };
};

export const PasswordFeedback = ({ password }) => {
  if (!password) return null;
  const { criteria, strength } = evaluatePassword(password);

  return (
    <div className="password-feedback-panel">
      <div className="strength-meter-bar">
        <div
          className={`bar-fill ${strength.className}`}
          style={{ width: `${(strength.score / 3) * 100}%` }}
        />
      </div>
      <span className="strength-label">
        Strength: <strong>{strength.label}</strong>
      </span>

      <ul className="criteria-list">
        <li className={criteria.length ? "met" : "unmet"}>
          {criteria.length ? <CheckCircleIcon size={14} /> : <span className="criteria-dot">•</span>}
          <span>At least 8 characters</span>
        </li>
        <li className={criteria.number ? "met" : "unmet"}>
          {criteria.number ? <CheckCircleIcon size={14} /> : <span className="criteria-dot">•</span>}
          <span>Contains at least 1 number</span>
        </li>
        <li className={criteria.special ? "met" : "unmet"}>
          {criteria.special ? <CheckCircleIcon size={14} /> : <span className="criteria-dot">•</span>}
          <span>Contains at least 1 special character</span>
        </li>
      </ul>
    </div>
  );
};
