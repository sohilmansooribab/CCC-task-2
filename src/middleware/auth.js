const jwt = require('jsonwebtoken');
const User = require('../models/User');
const BlacklistedToken = require('../models/BlacklistedToken');
const ApiError = require('../utils/ApiError');

/**
 * Extracts a JWT token from the Authorization Bearer header or cookies.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
};

/**
 * Authentication middleware that verifies the JWT, ensures it has not been
 * invalidated via logout, and attaches the authenticated user to `req.user`.
 */
const authenticate = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please provide a valid JWT token.'));
    }

    // Reject tokens that have been explicitly logged out
    const blacklisted = await BlacklistedToken.findOne({ token }).lean();
    if (blacklisted) {
      return next(new ApiError(401, 'Token has been invalidated. Please log in again.'));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new ApiError(500, 'Server configuration error: JWT_SECRET is not set.'));
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new ApiError(401, 'User associated with this token no longer exists.'));
    }

    req.user = user;
    req.token = token;
    req.tokenPayload = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'JWT token has expired. Please log in again.'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new ApiError(401, 'Invalid JWT token.'));
    }
    next(err);
  }
};

module.exports = {
  authenticate,
  extractToken,
};
