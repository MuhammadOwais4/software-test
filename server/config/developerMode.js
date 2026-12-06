const SystemSetting = require("../routes/models/SystemSetting");

// Developer mode tabhi "effective" hai jab developer ka heartbeat pichle 60 second mein aaya ho.
// Developer page band ho jaye to heartbeat ruk jata hai aur mode khud OFF ho jata hai.
const MODE_KEY = "developerMode";
const HEARTBEAT_KEY = "developerHeartbeat";
const TTL_MS = 60 * 1000;

async function upsert(key, value) {
  await SystemSetting.findOneAndUpdate({ key }, { key, value }, { upsert: true, new: true });
}

async function getDeveloperMode(now = new Date()) {
  const [mode, hb] = await Promise.all([
    SystemSetting.findOne({ key: MODE_KEY }).lean(),
    SystemSetting.findOne({ key: HEARTBEAT_KEY }).lean(),
  ]);
  const requested = mode?.value === true;
  const lastSeenAt = hb?.value ? new Date(hb.value) : null;
  const alive = !!lastSeenAt && now - lastSeenAt < TTL_MS;
  return { enabled: requested && alive, requested, lastSeenAt };
}

async function setDeveloperMode(enabled, now = new Date()) {
  await upsert(MODE_KEY, enabled === true);
  if (enabled === true) {
    await upsert(HEARTBEAT_KEY, now.toISOString());
  } else {
    await upsert(HEARTBEAT_KEY, null);
  }
  return getDeveloperMode(now);
}

async function touchHeartbeat(now = new Date()) {
  const current = await getDeveloperMode(now);
  if (current.requested) await upsert(HEARTBEAT_KEY, now.toISOString());
  return getDeveloperMode(now);
}

module.exports = { getDeveloperMode, setDeveloperMode, touchHeartbeat, TTL_MS };
