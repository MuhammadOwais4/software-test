import React from "react";

const PHONE_DISPLAY = "03151133645";
const PHONE_TEL = "+923151133645";
const BILLING_URL = "https://softtechnix.com";

// variant: "expired" (default) | "warning"
// dateText: warning mein expiry date dikhane ke liye, e.g. "16 Dec 2026"
export default function ExpiryBanner({ variant = "expired", dateText = "", onClose }) {
  const isWarning = variant === "warning";
  const line1 = isWarning
    ? `Your account will expire on ${dateText}. Please update your billing information to avoid interruption.`
    : "Your account has expired. You must update your billing information to reactivate it.";

  return (
    <div
      role="alert"
      style={{
        width: "100%",
        boxSizing: "border-box",
        padding: "18px 16px 14px",
        textAlign: "center",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        position: "relative",
      }}
    >
      {/* Highlighter-style yellow background */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: "10px 8px",
          background: isWarning
            ? "linear-gradient(100deg, #fed7aa 0%, #fdba74 100%)"
            : "linear-gradient(100deg, #fde047 0%, #facc15 100%)",
          transform: "rotate(-0.6deg)",
          borderRadius: "6px",
          boxShadow: "0 3px 10px rgba(250, 204, 21, 0.45)",
          zIndex: 0,
        }}
      />

      <div style={{ position: "relative", zIndex: 1 }}>
        <p style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#1f2937", lineHeight: 1.45 }}>
          {line1}
        </p>

        <p style={{ margin: "6px 0 0", fontSize: "17px", fontWeight: 700, color: "#1f2937", lineHeight: 1.5 }}>
          Please{" "}
          <a
            href={BILLING_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#15803d", textDecoration: "underline", fontWeight: 800 }}
          >
            click here
          </a>{" "}
          or contact Soft Technix Billing:{" "}
          <a href={`tel:${PHONE_TEL}`} style={{ color: "#1d4ed8", textDecoration: "none", fontWeight: 800 }}>
            {PHONE_DISPLAY}
          </a>
        </p>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss"
            style={{
              marginTop: "8px",
              background: "transparent",
              border: "none",
              color: "#374151",
              cursor: "pointer",
              fontSize: "13px",
              textDecoration: "underline",
            }}
          >
            Dismiss
          </button>
        )}
      </div>

      <div
        aria-hidden="true"
        style={{ position: "relative", zIndex: 1, width: "36px", height: "4px", margin: "12px auto 0", borderRadius: "4px", background: "#3b82f6" }}
      />
    </div>
  );
}
