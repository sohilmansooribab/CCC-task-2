# Blog Platform & JWT Authentication REST API

A clean, modular RESTful API built with **Node.js**, **Express**, **MongoDB (Mongoose)**, and **JWT (JSON Web Token)** authentication, complete with image upload support (**Multer**), interactive **Swagger / OpenAPI 3.0** documentation, a **Postman / Thunder Client** collection, and automated integration tests.

## Features

- **User Authentication (JWT)**
  - **Signup** (`POST /api/auth/signup`): Register with `username`, `email`, `password`, and optional profile details (`bio`, `profilePicture` via URL or multipart image upload).
  - **Login** (`POST /api/auth/login`): Authenticate using `email` or `username` + `password` and receive a signed JWT token (in JSON response and `HttpOnly` cookie).
  - **Logout** (`POST /api/auth/logout`): Securely invalidates the active JWT token using a MongoDB TTL-indexed blacklist and clears the auth cookie.
  - **Profile Management** (`GET /api/auth/profile`, `PUT /api/auth/profile`, `PATCH /api/auth/profile`): Fetch and update authenticated user details.
- **Blog CRUD Operations**
  - **Create Post** (`POST /api/posts`): Create posts with `title`, `description`, optional `image` upload (or URL), optional `tags`, and automatic `publishedAt` / `createdAt` timestamps.
  - **Read Posts** (`GET /api/posts`, `GET /api/posts/:id`): Fetch single or paginated lists of posts with optional `search`, `tag`, and `author` query filters.
  - **Update Post** (`PUT /api/posts/:id`, `PATCH /api/posts/:id`): Author-only editing of post fields and image.
  - **Delete Post** (`DELETE /api/posts/:id`): Author-only deletion (also removes locally uploaded images).
- **Documentation & Testing**
  - Interactive Swagger UI at `GET /api-docs` and OpenAPI JSON at `GET /api-docs.json`
  - Full endpoint & error reference in [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)
  - Ready-to-import Postman / Thunder Client collection in [`docs/postman_collection.json`](docs/postman_collection.json)
  - Automated end-to-end test suite (`npm test`)

## Project Structure

```text
├── docs/
│   ├── API_DOCUMENTATION.md     # Detailed API reference, JWT flow, examples, errors
│   └── postman_collection.json  # Postman v2.1 collection (importable in Postman & Thunder Client)
├── src/
│   ├── config/
│   │   ├── db.js                # MongoDB connection setup
│   │   └── swagger.js           # OpenAPI 3.0 / Swagger JSDoc configuration
│   ├── controllers/
│   │   ├── authController.js    # Signup, login, logout, profile handlers
│   │   └── postController.js    # Blog CRUD + search/filter handlers
│   ├── middleware/
│   │   ├── auth.js              # JWT verification & blacklist check
│   │   ├── errorHandler.js      # Centralized error normalization
│   │   └── upload.js            # Multer image upload configuration
│   ├── models/
│   │   ├── BlacklistedToken.js  # TTL-indexed invalidated JWT store
│   │   ├── Post.js              # Blog post schema
│   │   └── User.js              # User schema with bcrypt password hashing
│   ├── routes/
│   │   ├── authRoutes.js        # /api/auth routes + Swagger JSDoc
│   │   └── postRoutes.js        # /api/posts routes + Swagger JSDoc
│   ├── utils/
│   │   ├── ApiError.js          # Custom HTTP operational error class
│   │   └── fileHelper.js        # Local upload cleanup helper
│   ├── app.js                   # Express app setup
│   └── server.js                # Server entry point
├── tests/
│   └── api.test.js              # Integration tests for auth & blog CRUD
├── uploads/                     # Uploaded images directory
├── .env.example                 # Environment variable template
└── package.json
```

## Setup & Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` (already created for local dev) and adjust if needed:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://127.0.0.1:27017/blog_platform_db
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRES_IN=1d
   ```

3. **Ensure MongoDB is running** on `127.0.0.1:27017` (or set `MONGODB_URI`).

4. **Start the server:**
   ```bash
   npm start
   # or with auto-reload:
   npm run dev
   ```

5. **Open Swagger UI:**
   Visit `http://localhost:5000/api-docs`

6. **Run automated tests:**
   ```bash
   npm test
   ```
