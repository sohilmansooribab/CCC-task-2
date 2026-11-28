const express = require('express');
const {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
} = require('../controllers/postController');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Blog Posts
 *   description: Blog CRUD operations with optional image upload, tags, and search filters
 */

/**
 * @swagger
 * /api/posts:
 *   get:
 *     summary: Fetch all blog posts (with optional search, tag, author, and pagination)
 *     tags: [Blog Posts]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Case-insensitive keyword search across title, description, and tags
 *       - in: query
 *         name: tag
 *         schema:
 *           type: string
 *         description: Filter posts containing a specific tag
 *       - in: query
 *         name: author
 *         schema:
 *           type: string
 *         description: Filter posts by author MongoDB ObjectId
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of posts per page
 *     responses:
 *       200:
 *         description: List of blog posts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 count:
 *                   type: integer
 *                   example: 2
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *                 posts:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Post'
 *       400:
 *         description: Invalid query parameter (e.g., malformed author ID)
 *   post:
 *     summary: Create a new blog post
 *     tags: [Blog Posts]
 *     security:
 *       - bearerAuth: []
 *     description: Creates a new blog post for the authenticated user. Supports JSON or multipart/form-data for uploading an image file.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PostInput'
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description]
 *             properties:
 *               title:
 *                 type: string
 *                 example: Getting Started with Node.js and MongoDB
 *               description:
 *                 type: string
 *                 example: A complete walkthrough of building REST APIs with Express and Mongoose.
 *               tags:
 *                 type: string
 *                 description: Comma-separated tags (e.g., "nodejs,mongodb,api")
 *                 example: nodejs,mongodb,api
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Post created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Post created successfully.
 *                 post:
 *                   $ref: '#/components/schemas/Post'
 *       400:
 *         description: Validation error or invalid image type
 *       401:
 *         description: Unauthorized
 */
router.get('/', getAllPosts);
router.post('/', authenticate, upload.single('image'), createPost);

/**
 * @swagger
 * /api/posts/{id}:
 *   get:
 *     summary: Fetch a single blog post by ID
 *     tags: [Blog Posts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB ObjectId of the blog post
 *     responses:
 *       200:
 *         description: Blog post retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 post:
 *                   $ref: '#/components/schemas/Post'
 *       400:
 *         description: Invalid post ID format
 *       404:
 *         description: Post not found
 *   put:
 *     summary: Update an existing blog post (author only)
 *     tags: [Blog Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PostInput'
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               tags:
 *                 type: string
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Post updated successfully
 *       400:
 *         description: Invalid input or post ID
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not the post author)
 *       404:
 *         description: Post not found
 *   patch:
 *     summary: Partially update an existing blog post (author only)
 *     tags: [Blog Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PostInput'
 *     responses:
 *       200:
 *         description: Post updated successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Post not found
 *   delete:
 *     summary: Delete a blog post (author only)
 *     tags: [Blog Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Post deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Post deleted successfully.
 *       400:
 *         description: Invalid post ID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not the post author)
 *       404:
 *         description: Post not found
 */
router.get('/:id', getPostById);
router.put('/:id', authenticate, upload.single('image'), updatePost);
router.patch('/:id', authenticate, upload.single('image'), updatePost);
router.delete('/:id', authenticate, deletePost);

module.exports = router;
