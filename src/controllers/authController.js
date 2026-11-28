const jwt = require('jsonwebtoken');
const User = require('../models/User');
const BlacklistedToken = require('../models/BlacklistedToken');
const ApiError = require('../utils/ApiError');
const { removeLocalUpload } = require('../utils/fileHelper');

/**
 * Signs a JWT token containing basic user claims.
 * @param {import('mongoose').Document} user
 * @returns {string}
 */
const signToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'Server configuration error: JWT_SECRET is not set.');
  }
  return jwt.sign(
    {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
};

/**
 * Sets an HttpOnly cookie with the JWT token for browser/cookie-capable clients.
 * @param {import('express').Response} res
 * @param {string} token
 */
const setAuthCookie = (res, token) => {
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 1 day
  });
};

/**
 * POST /api/auth/signup
 * Registers a new user account and returns a signed JWT token.
 */
const signup = async (req, res, next) => {
  const uploadedFilePath = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    const { username, email, password, bio, profilePicture } = req.body;

    if (!username || !email || !password) {
      if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
      return next(new ApiError(400, 'Username, email, and password are required.'));
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase().trim() }, { username: username.trim() }],
    });

    if (existingUser) {
      if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
      const conflictField =
        existingUser.email === email.toLowerCase().trim() ? 'email' : 'username';
      return next(new ApiError(409, `A user with that ${conflictField} already exists.`));
    }

    const user = await User.create({
      username,
      email,
      password,
      bio: bio || '',
      profilePicture: uploadedFilePath || profilePicture || '',
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      token,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
    next(err);
  }
};

/**
 * POST /api/auth/login
 * Authenticates an existing user with email or username and password, returning a JWT.
 */
const login = async (req, res, next) => {
  try {
    const { email, username, identifier, password } = req.body;
    const loginKey = identifier || email || username;

    if (!loginKey || !password) {
      return next(new ApiError(400, 'Email (or username) and password are required.'));
    }

    const normalizedKey = String(loginKey).trim();
    const user = await User.findOne({
      $or: [{ email: normalizedKey.toLowerCase() }, { username: normalizedKey }],
    }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return next(new ApiError(401, 'Invalid credentials.'));
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/logout
 * Invalidates the active JWT token by storing it in the blacklist until expiration
 * and clears the auth cookie.
 */
const logout = async (req, res, next) => {
  try {
    const token = req.token;
    const expMs = req.tokenPayload && req.tokenPayload.exp
      ? req.tokenPayload.exp * 1000
      : Date.now() + 24 * 60 * 60 * 1000;

    await BlacklistedToken.findOneAndUpdate(
      { token },
      { token, expiresAt: new Date(expMs) },
      { upsert: true, new: true }
    );

    res.clearCookie('token');

    res.status(200).json({
      success: true,
      message: 'Logged out successfully. JWT token has been invalidated.',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/auth/profile
 * Returns the authenticated user's profile information.
 */
const getProfile = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: req.user.toPublicProfile(),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT/PATCH /api/auth/profile
 * Updates the authenticated user's profile details (username, email, bio, profilePicture, password).
 */
const updateProfile = async (req, res, next) => {
  const uploadedFilePath = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    const { username, email, bio, profilePicture, password } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
      return next(new ApiError(404, 'User not found.'));
    }

    if (username !== undefined && username.trim() !== user.username) {
      const existingUsername = await User.findOne({
        username: username.trim(),
        _id: { $ne: user._id },
      });
      if (existingUsername) {
        if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
        return next(new ApiError(409, 'Username is already taken.'));
      }
      user.username = username;
    }

    if (email !== undefined && email.toLowerCase().trim() !== user.email) {
      const existingEmail = await User.findOne({
        email: email.toLowerCase().trim(),
        _id: { $ne: user._id },
      });
      if (existingEmail) {
        if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
        return next(new ApiError(409, 'Email is already registered.'));
      }
      user.email = email;
    }

    if (bio !== undefined) {
      user.bio = bio;
    }

    if (uploadedFilePath) {
      removeLocalUpload(user.profilePicture);
      user.profilePicture = uploadedFilePath;
    } else if (profilePicture !== undefined) {
      if (user.profilePicture && user.profilePicture !== profilePicture) {
        removeLocalUpload(user.profilePicture);
      }
      user.profilePicture = profilePicture;
    }

    if (password !== undefined && password !== '') {
      user.password = password;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: user.toPublicProfile(),
    });
  } catch (err) {
    if (uploadedFilePath) removeLocalUpload(uploadedFilePath);
    next(err);
  }
};

module.exports = {
  signup,
  login,
  logout,
  getProfile,
  updateProfile,
};
