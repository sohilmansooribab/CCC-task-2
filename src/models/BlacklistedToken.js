const mongoose = require('mongoose');

/**
 * Stores invalidated JWT tokens upon user logout until their natural expiration.
 * MongoDB's TTL index automatically removes documents once `expiresAt` is reached.
 */
const blacklistedTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 }, // TTL index: auto-delete at expiresAt
  },
});

module.exports = mongoose.model('BlacklistedToken', blacklistedTokenSchema);
