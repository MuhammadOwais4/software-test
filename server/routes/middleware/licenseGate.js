const { readAuth } = require("./auth");
const { getLicense } = require("../../config/license");
const { getDeveloperMode } = require("../../config/developerMode");

const WRITE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

// Developer ke liye koi restriction nahi. Baaki users:
//  - license expired ho to 403 (LICENSE_EXPIRED)
//  - developer mode on ho to write requests 423 (DEVELOPER_MODE)
module.exports = async function licenseGate(req, res, next) {
  // Yeh routes gate se bahar hain: login, license status, developer-mode status/toggle, health
  if (
    req.path.startsWith("/api/auth") ||
    req.path.startsWith("/api/license") ||
    req.path.startsWith("/api/system") ||
    req.path === "/api/health"
  ) {
    return next();
  }

  const auth = readAuth(req);
  if (auth?.role === "developer") return next();

  let license;
  try {
    license = await getLicense();
  } catch (err) {
    return next(err);
  }
  if (license.status === "expired") {
    return res.status(403).json({
      success: false,
      code: "LICENSE_EXPIRED",
      message: "Your account has expired. Please update your billing information to reactivate it.",
      expiresAt: license.expiresAt,
    });
  }

  if (WRITE_METHODS.includes(req.method)) {
    try {
      const mode = await getDeveloperMode();
      if (mode.enabled) {
        return res.status(423).json({
          success: false,
          code: "DEVELOPER_MODE",
          message: "The system is under developer maintenance. Please try again shortly.",
        });
      }
    } catch (err) {
      return next(err);
    }
  }

  res.setHeader("X-License-Status", license.status);
  next();
};
