const express = require("express");
const { readAuth } = require("./middleware/auth");
const { setExpiresAt } = require("../config/license");
const { getDeveloperMode, setDeveloperMode, touchHeartbeat } = require("../config/developerMode");

const router = express.Router();

function requireDeveloper(req, res) {
  const auth = readAuth(req);
  if (auth?.role !== "developer") {
    res.status(403).json({ success: false, message: "Only developer can do this" });
    return false;
  }
  return true;
}

// GET /api/system/developer-mode (public): effective status
router.get("/developer-mode", async (req, res) => {
  try {
    const mode = await getDeveloperMode();
    res.json({ success: true, enabled: mode.enabled });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/system/developer-mode  { enabled: true|false }  (sirf developer)
router.put("/developer-mode", async (req, res) => {
  if (!requireDeveloper(req, res)) return;
  try {
    const mode = await setDeveloperMode(req.body?.enabled === true);
    res.json({ success: true, enabled: mode.enabled });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/system/developer-mode/heartbeat (sirf developer): page khula hai to har 20s
router.post("/developer-mode/heartbeat", async (req, res) => {
  if (!requireDeveloper(req, res)) return;
  try {
    const mode = await touchHeartbeat();
    res.json({ success: true, enabled: mode.enabled });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/system/license-expiry  { expiresAt: "YYYY-MM-DD" }  (sirf developer)
router.put("/license-expiry", async (req, res) => {
  if (!requireDeveloper(req, res)) return;
  try {
    const value = await setExpiresAt(req.body?.expiresAt);
    res.json({ success: true, expiresAt: value });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
