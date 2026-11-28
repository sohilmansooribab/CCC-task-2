const mongoose = require('mongoose');
const Post = require('../models/Post');
const ApiError = require('../utils/ApiError');
const { removeLocalUpload } = require('../utils/fileHelper');

/**
 * POST /api/posts
 * Creates a new blog post authored by the authenticated user.
 */
const createPost = async (req, res, next) => {
  const uploadedImagePath = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    const { title, description, tags, image } = req.body;

    if (!title || !description) {
      if (uploadedImagePath) removeLocalUpload(uploadedImagePath);
      return next(new ApiError(400, 'Title and description are required.'));
    }

    const post = await Post.create({
      title,
      description,
      tags: tags || [],
      image: uploadedImagePath || image || '',
      author: req.user._id,
      publishedAt: new Date(),
    });

    await post.populate('author', 'username email bio profilePicture');

    res.status(201).json({
      success: true,
      message: 'Post created successfully.',
      post,
    });
  } catch (err) {
    if (uploadedImagePath) removeLocalUpload(uploadedImagePath);
    next(err);
  }
};

/**
 * GET /api/posts
 * Retrieves blog posts with optional search, tag, author, and pagination filters.
 */
const getAllPosts = async (req, res, next) => {
  try {
    const { search, tag, author, page = 1, limit = 10 } = req.query;

    const filter = {};

    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    }

    if (tag && String(tag).trim()) {
      filter.tags = String(tag).trim().toLowerCase();
    }

    if (author && String(author).trim()) {
      if (!mongoose.Types.ObjectId.isValid(author)) {
        return next(new ApiError(400, 'Invalid author ID format.'));
      }
      filter.author = author;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate('author', 'username bio profilePicture')
        .sort({ publishedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Post.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: posts.length,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
      posts,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/posts/:id
 * Retrieves a single blog post by its ID.
 */
const getPostById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, 'Invalid post ID format.'));
    }

    const post = await Post.findById(id).populate('author', 'username bio profilePicture');
    if (!post) {
      return next(new ApiError(404, 'Post not found.'));
    }

    res.status(200).json({
      success: true,
      post,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT/PATCH /api/posts/:id
 * Updates an existing blog post. Only the post author is authorized to edit it.
 */
const updatePost = async (req, res, next) => {
  const uploadedImagePath = req.file ? `/uploads/${req.file.filename}` : null;

  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      if (uploadedImagePath) removeLocalUpload(uploadedImagePath);
      return next(new ApiError(400, 'Invalid post ID format.'));
    }

    const post = await Post.findById(id);
    if (!post) {
      if (uploadedImagePath) removeLocalUpload(uploadedImagePath);
      return next(new ApiError(404, 'Post not found.'));
    }

    if (post.author.toString() !== req.user._id.toString()) {
      if (uploadedImagePath) removeLocalUpload(uploadedImagePath);
      return next(new ApiError(403, 'Forbidden: you can only update your own posts.'));
    }

    const { title, description, tags, image } = req.body;

    if (title !== undefined) post.title = title;
    if (description !== undefined) post.description = description;
    if (tags !== undefined) post.tags = tags;

    if (uploadedImagePath) {
      removeLocalUpload(post.image);
      post.image = uploadedImagePath;
    } else if (image !== undefined) {
      if (post.image && post.image !== image) {
        removeLocalUpload(post.image);
      }
      post.image = image;
    }

    await post.save();
    await post.populate('author', 'username bio profilePicture');

    res.status(200).json({
      success: true,
      message: 'Post updated successfully.',
      post,
    });
  } catch (err) {
    if (uploadedImagePath) removeLocalUpload(uploadedImagePath);
    next(err);
  }
};

/**
 * DELETE /api/posts/:id
 * Deletes a blog post. Only the post author is authorized to delete it.
 */
const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, 'Invalid post ID format.'));
    }

    const post = await Post.findById(id);
    if (!post) {
      return next(new ApiError(404, 'Post not found.'));
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return next(new ApiError(403, 'Forbidden: you can only delete your own posts.'));
    }

    removeLocalUpload(post.image);
    await post.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Post deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
};
