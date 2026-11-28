const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Post title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters long'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Post description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters long'],
    },
    tags: {
      type: [String],
      default: [],
      set: (tags) => {
        if (!tags) return [];
        const list = Array.isArray(tags) ? tags : String(tags).split(',');
        return [...new Set(list.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
      },
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Post author is required'],
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Text index to support keyword searching across title, description, and tags
postSchema.index({ title: 'text', description: 'text', tags: 'text' });

module.exports = mongoose.model('Post', postSchema);
