import React, { createContext, useCallback, useState } from "react";
import ConfirmationModal from "../components/ConfirmationModal";

export const ModalContext = createContext();

export const ModalProvider = ({ children }) => {
  const [modal, setModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "info", // "success", "error", "warning", "info"
    confirmText: "OK",
    cancelText: "Cancel",
    onConfirm: null,
    onCancel: null,
  });

  const closeModal = useCallback(() => {
    setModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const showAlert = useCallback(
    ({ title = "Alert", message, type = "info", confirmText = "OK", onConfirm }) => {
      setModal({
        isOpen: true,
        title,
        message,
        type,
        confirmText,
        cancelText: null,
        onConfirm: () => {
          closeModal();
          if (onConfirm) onConfirm();
        },
        onCancel: closeModal,
      });
    },
    [closeModal]
  );

  const showConfirm = useCallback(
    ({
      title = "Confirm",
      message,
      type = "warning",
      confirmText = "Yes, Continue",
      cancelText = "Cancel",
      onConfirm,
      onCancel,
    }) => {
      setModal({
        isOpen: true,
        title,
        message,
        type,
        confirmText,
        cancelText,
        onConfirm: () => {
          closeModal();
          if (onConfirm) onConfirm();
        },
        onCancel: () => {
          closeModal();
          if (onCancel) onCancel();
        },
      });
    },
    [closeModal]
  );

  return (
    <ModalContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {modal.isOpen && (
        <ConfirmationModal
          title={modal.title}
          message={modal.message}
          type={modal.type}
          confirmText={modal.confirmText}
          cancelText={modal.cancelText}
          onConfirm={modal.onConfirm}
          onCancel={modal.onCancel}
        />
      )}
    </ModalContext.Provider>
  );
};
