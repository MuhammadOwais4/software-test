const SystemSetting = require("../routes/models/SystemSetting");

// Expiry date developer dashboard se set hoti hai (DB mein). Default sirf pehli baar ke liye.
const KEY = "licenseExpiresAt";
const DEFAULT_EXPIRES_AT = "2026-12-16T00:00:00+05:00";
const DAY_MS = 24 * 60 * 60 * 1000;

async function getExpiresAt() {
  try {
    const setting = await SystemSetting.findOne({ key: KEY }).lean();
    if (setting?.value) return new Date(setting.value);
  } catch {
    /* DB issue: default use karo */
  }
  return new Date(DEFAULT_EXPIRES_AT);
}

// Developer se aayi date (YYYY-MM-DD) ko Karachi ke din ke shuru (00:00 PKT) mein save karta hai
async function setExpiresAt(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) {
    throw new Error("Date format YYYY-MM-DD hona chahiye");
  }
  const value = new Date(`${dateStr}T00:00:00+05:00`);
  if (isNaN(value.getTime())) throw new Error("Invalid date");
  await SystemSetting.findOneAndUpdate(
    { key: KEY },
    { key: KEY, value: value.toISOString() },
    { upsert: true, new: true }
  );
  return value;
}

// Warn aur grace days ab bhi env se (default 3)
async function getLicense(now = new Date()) {
  const expiresAt = await getExpiresAt();
  const graceDays = Number(process.env.LICENSE_GRACE_DAYS || 3);
  const warnDays = Number(process.env.LICENSE_WARN_DAYS || 3);
  const graceEndsAt = new Date(expiresAt.getTime() + graceDays * DAY_MS);
  const warnAt = new Date(expiresAt.getTime() - warnDays * DAY_MS);

  // active -> warning (expiry se pehle) -> grace (expiry ke baad) -> expired
  let status = "active";
  if (now >= graceEndsAt) status = "expired";
  else if (now >= expiresAt) status = "grace";
  else if (now >= warnAt) status = "warning";

  return {
    status,
    expiresAt,
    graceEndsAt,
    daysLeft: Math.ceil((expiresAt - now) / DAY_MS),
  };
}

module.exports = { getLicense, setExpiresAt, getExpiresAt };
