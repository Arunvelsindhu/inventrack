const jwt = require('jsonwebtoken');

/**
 * Verifies the JWT from the Authorization header and attaches
 * the decoded user payload to req.user. All protected routes
 * must pass through this middleware first.
 */
function protect(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Not authorized. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, name, email, role }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Not authorized. Token invalid or expired.' });
  }
}

module.exports = { protect };
