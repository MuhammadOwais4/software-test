const jwt = require("jsonwebtoken");

// Bearer token se user ka { userId, role } nikalta hai. Na ho ya invalid ho to null.
function readAuth(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.SECURE_KEY);
  } catch {
    return null;
  }
}

module.exports = { readAuth };
