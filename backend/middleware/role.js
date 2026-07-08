/**
 * Restricts a route to specific roles.
 * Usage: router.delete('/:id', protect, allowRoles('admin'), controller)
 *
 * This is the backend enforcement layer for role-based access.
 * The frontend also hides UI actions the user isn't permitted to take,
 * but that is a UX convenience only — every permission is re-validated
 * here so a Staff user calling the API directly cannot bypass it.
 */
function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authorized.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Requires role: ${roles.join(' or ')}.`,
      });
    }
    next();
  };
}

module.exports = { allowRoles };
