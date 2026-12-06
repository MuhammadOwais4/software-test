const express = require("express");
const { getLicense } = require("../config/license");

const router = express.Router();

// GET /api/license/status (public): banner dikhane ke liye
router.get("/status", async (req, res) => {
  try {
    res.json({ success: true, data: await getLicense() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
