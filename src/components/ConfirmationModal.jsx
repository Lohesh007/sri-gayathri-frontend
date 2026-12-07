import React, { useEffect } from "react";
import {
  CheckCircleIcon,
  AlertCircleIcon,
  WarningIcon,
  InfoIcon,
} from "./Icons";
import "../styles/ConfirmationModal.css";

const ConfirmationModal = ({
  title = "Notification",
  message,
  type = "info", // "success", "error", "warning", "info"
  confirmText = "OK",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (onCancel) {
          onCancel();
        } else if (onConfirm) {
          onConfirm();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel, onConfirm]);

  const getIcon = () => {
    switch (type) {
      case "success":
        return <CheckCircleIcon size={28} />;
      case "error":
        return <AlertCircleIcon size={28} />;
      case "warning":
        return <WarningIcon size={28} />;
      case "info":
      default:
        return <InfoIcon size={28} />;
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-message"
    >
      <div className="modal-box">
        <div className={`modal-icon ${type}`} aria-hidden="true">
          {getIcon()}
        </div>
        <h2 id="confirm-modal-title" className="modal-title">
          {title}
        </h2>
        <p id="confirm-modal-message" className="modal-message">
          {message}
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className={`confirm-btn ${type}`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
          {onCancel && cancelText && (
            <button type="button" className="cancel-btn" onClick={onCancel}>
              {cancelText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
