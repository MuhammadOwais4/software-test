import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/AuthContext/AuthContext";
import ExpiryBanner from "@/components/components/ExpiryBanner";

const API = `${import.meta.env.VITE_API_ORIGIN}/api`;

function getToken() {
  return (
    localStorage.getItem("accessToken") ||
    localStorage.getItem("authToken") ||
    localStorage.getItem("token") ||
    ""
  );
}

// Karachi ki date ko YYYY-MM-DD mein
function toKarachiDateInput(iso) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Karachi",
  }).format(new Date(iso));
}

function formatKarachiDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
}

// Global guard:
//  - Developer: Developer Mode toggle + License expiry date picker
//  - Developer mode ON hone par baaki users ki screen freeze (overlay)
//  - License warning / grace / expired banner
export default function SystemGuard() {
  const { user } = useAuth();
  const [devMode, setDevMode] = useState(false);
  const [license, setLicense] = useState(null);
  const [busy, setBusy] = useState(false);
  const [bannerClosed, setBannerClosed] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [dateValue, setDateValue] = useState("");
  const [saving, setSaving] = useState(false);

  const isDeveloper = user?.role === "developer";

  const refresh = useCallback(async () => {
    try {
      const [modeRes, licRes] = await Promise.all([
        fetch(`${API}/system/developer-mode`),
        fetch(`${API}/license/status`),
      ]);
      const mode = await modeRes.json();
      const lic = await licRes.json();
      setDevMode(mode.enabled === true);
      setLicense(lic.data || null);
    } catch {
      /* network issue: last known state rakho */
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, [refresh]);

  // Developer mode ON hai aur developer page khula hai to har 20s heartbeat bhejo.
  // Page band hone par heartbeat ruk jata hai aur server 60s mein mode khud OFF kar deta hai.
  useEffect(() => {
    if (!isDeveloper || !devMode) return undefined;
    const beat = () =>
      fetch(`${API}/system/developer-mode/heartbeat`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
      }).catch(() => {});
    beat();
    const timer = setInterval(beat, 20000);
    return () => clearInterval(timer);
  }, [isDeveloper, devMode]);

  // Panel khulne par maujooda expiry date dikhao
  useEffect(() => {
    if (panelOpen && license?.expiresAt) setDateValue(toKarachiDateInput(license.expiresAt));
  }, [panelOpen, license]);

  const toggleDeveloperMode = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${API}/system/developer-mode`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ enabled: !devMode }),
      });
      const data = await res.json();
      if (res.status === 403) {
        throw new Error("Your session has expired. Please log out and log in again.");
      }
      if (!res.ok) throw new Error(data.message || "Could not change developer mode");
      setDevMode(data.enabled === true);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveExpiryDate = async () => {
    if (!dateValue) return alert("Please select a date first");
    setSaving(true);
    try {
      const res = await fetch(`${API}/system/license-expiry`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ expiresAt: dateValue }),
      });
      const data = await res.json();
      if (res.status === 403) {
        throw new Error("Your session has expired. Please log out and log in again.");
      }
      if (!res.ok) throw new Error(data.message || "Could not save the date");
      await refresh();
      setPanelOpen(false);
      setBannerClosed(false);
      alert(`Expiry date saved: ${formatKarachiDate(data.expiresAt)}`);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const isLicenseBanner = license && ["warning", "grace", "expired"].includes(license.status);
  const showLicenseBanner = isLicenseBanner && (license.status === "expired" || !bannerClosed);
  const expiryDateText = formatKarachiDate(license?.expiresAt);

  return (
    <>
      {isDeveloper && (
        <>
          <button
            type="button"
            onClick={toggleDeveloperMode}
            disabled={busy}
            style={{
              position: "fixed",
              left: 16,
              bottom: 16,
              zIndex: 9998,
              padding: "10px 16px",
              borderRadius: 999,
              border: "none",
              fontWeight: 700,
              fontSize: 13,
              color: "#fff",
              cursor: busy ? "wait" : "pointer",
              background: devMode
                ? "linear-gradient(90deg, #dc2626, #f97316)"
                : "linear-gradient(90deg, #059669, #0891b2)",
              boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
            }}
          >
            Developer Mode: {devMode ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            style={{
              position: "fixed",
              left: 16,
              bottom: 64,
              zIndex: 9998,
              padding: "8px 14px",
              borderRadius: 999,
              border: "none",
              fontWeight: 700,
              fontSize: 12,
              color: "#fff",
              cursor: "pointer",
              background: "linear-gradient(90deg, #7c3aed, #db2777)",
              boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
            }}
          >
            License Expiry: {license?.expiresAt ? formatKarachiDate(license.expiresAt) : "—"}
          </button>

          {panelOpen && (
            <div
              style={{
                position: "fixed",
                left: 16,
                bottom: 110,
                zIndex: 9998,
                width: 280,
                padding: 16,
                borderRadius: 14,
                background: "#ffffff",
                boxShadow: "0 12px 30px rgba(0,0,0,0.25)",
                fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
              }}
            >
              <div style={{ fontWeight: 800, color: "#7c3aed", marginBottom: 10 }}>Set expiry date</div>
              <label style={{ display: "block", fontSize: 12, color: "#4b5563", marginBottom: 6 }}>
                Account expiry date
              </label>
              <input
                type="date"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "2px solid #c4b5fd",
                  fontSize: 14,
                  boxSizing: "border-box",
                }}
              />
              <p style={{ fontSize: 11, color: "#6b7280", margin: "8px 0 12px" }}>
                Warning banner shows 3 days before this date. Grace period: 3 days after expiry.
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveExpiryDate}
                  disabled={saving}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    border: "none",
                    color: "#fff",
                    fontWeight: 700,
                    cursor: saving ? "wait" : "pointer",
                    background: "linear-gradient(90deg, #7c3aed, #db2777)",
                  }}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Baaki users ke liye freeze overlay */}
      {!isDeveloper && devMode && (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            background: "rgba(15, 23, 42, 0.78)",
            backdropFilter: "blur(2px)",
            cursor: "not-allowed",
          }}
        >
          <div
            style={{
              maxWidth: 440,
              padding: "28px 26px",
              borderRadius: 16,
              background: "#ffffff",
              textAlign: "center",
              fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
              boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
            }}
          >
            <div style={{ fontSize: 40, marginBottom: 8 }}>🛠️</div>
            <h3 style={{ margin: "0 0 8px", color: "#7c3aed", fontWeight: 800, fontSize: 20 }}>
              System is under developer maintenance
            </h3>
            <p style={{ margin: 0, color: "#374151", fontSize: 14, lineHeight: 1.5 }}>
              Buttons are frozen for now. The system resumes automatically once the developer turns developer mode off or leaves the page.
            </p>
          </div>
        </div>
      )}

      {/* License banner: warning, grace ya expired par */}
      {!isDeveloper && license && showLicenseBanner && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9997,
            background: "#fefce8",
            boxShadow: "0 4px 14px rgba(0,0,0,0.12)",
          }}
        >
          {license.status === "warning" ? (
            <ExpiryBanner variant="warning" dateText={expiryDateText} onClose={() => setBannerClosed(true)} />
          ) : (
            <ExpiryBanner
              variant="expired"
              onClose={license.status === "grace" ? () => setBannerClosed(true) : undefined}
            />
          )}
        </div>
      )}
    </>
  );
}
