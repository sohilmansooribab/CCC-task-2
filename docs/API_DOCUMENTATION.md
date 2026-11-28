# Comprehensive API Documentation

**Base URL:** `http://localhost:5000`  
**Interactive Swagger UI:** `http://localhost:5000/api-docs`  
**OpenAPI Spec JSON:** `http://localhost:5000/api-docs.json`  
**Postman / Thunder Client Collection:** `docs/postman_collection.json`

---

## 1. Authentication Flow & JWT Token Usage

### How JWT Sessions Work in This API
1. **Signup (`POST /api/auth/signup`) or Login (`POST /api/auth/login`):**
   - The server validates credentials (hashing passwords with `bcryptjs` on signup and verifying via `bcrypt.compare` on login).
   - A signed **JSON Web Token (JWT)** containing `{ id, username, email, iat, exp }` is generated using `JWT_SECRET` and `JWT_EXPIRES_IN` (default `1d`).
   - The token is returned in the JSON response (`token`) **and** set as an `HttpOnly` cookie named `token`.
2. **Accessing Protected Routes:**
   - Include the token in the HTTP `Authorization` header:
     ```http
     Authorization: Bearer <your_jwt_token>
     ```
   - Alternatively, cookie-aware clients automatically send the `token` cookie.
3. **Token Verification (`authenticate` middleware):**
   - Extracts the token from the `Authorization: Bearer ...` header (or `token` cookie).
   - Checks the `BlacklistedToken` collection in MongoDB to verify the token has not been logged out.
   - Verifies the JWT signature and expiration via `jsonwebtoken`.
   - Loads the corresponding user from MongoDB and attaches `req.user` to the request.
4. **Secure Logout (`POST /api/auth/logout`):**
   - Stores the active JWT in MongoDB's `BlacklistedToken` collection with a TTL index set to the token's `exp` timestamp (so MongoDB automatically cleans up expired tokens).
   - Clears the `token` cookie.
   - Any subsequent request using that token is rejected with `401 Unauthorized`.

---

## 2. Authentication Endpoints

### 2.1 Signup (Register User)
- **Method & Route:** `POST /api/auth/signup`
- **Auth Required:** No
- **Content-Type:** `application/json` or `multipart/form-data` (for uploading `profilePicture`)

**Request Body (JSON Example):**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "Password123!",
  "bio": "Backend engineer & technical blogger",
  "profilePicture": "https://example.com/avatars/john.png"
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "User registered successfully.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "674a1f2c9d1b4e0012ab3456",
    "username": "johndoe",
    "email": "john@example.com",
    "bio": "Backend engineer & technical blogger",
    "profilePicture": "https://example.com/avatars/john.png",
    "createdAt": "2026-09-01T10:00:00.000Z",
    "updatedAt": "2026-09-01T10:00:00.000Z"
  }
}
```

---

### 2.2 Login
- **Method & Route:** `POST /api/auth/login`
- **Auth Required:** No
- **Content-Type:** `application/json`

**Request Body (Example — accepts `email`, `username`, or `identifier`):**
```json
{
  "email": "john@example.com",
  "password": "Password123!"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Logged in successfully.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "674a1f2c9d1b4e0012ab3456",
    "username": "johndoe",
    "email": "john@example.com",
    "bio": "Backend engineer & technical blogger",
    "profilePicture": "https://example.com/avatars/john.png",
    "createdAt": "2026-09-01T10:00:00.000Z",
    "updatedAt": "2026-09-01T10:00:00.000Z"
  }
}
```

---

### 2.3 Logout
- **Method & Route:** `POST /api/auth/logout`
- **Auth Required:** Yes (`Authorization: Bearer <token>`)

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Logged out successfully. JWT token has been invalidated."
}
```

---

### 2.4 Fetch Profile
- **Method & Route:** `GET /api/auth/profile`
- **Auth Required:** Yes (`Authorization: Bearer <token>`)

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "user": {
    "id": "674a1f2c9d1b4e0012ab3456",
    "username": "johndoe",
    "email": "john@example.com",
    "bio": "Backend engineer & technical blogger",
    "profilePicture": "https://example.com/avatars/john.png",
    "createdAt": "2026-09-01T10:00:00.000Z",
    "updatedAt": "2026-09-01T10:00:00.000Z"
  }
}
```

---

### 2.5 Update Profile
- **Method & Route:** `PUT /api/auth/profile` or `PATCH /api/auth/profile`
- **Auth Required:** Yes (`Authorization: Bearer <token>`)
- **Content-Type:** `application/json` or `multipart/form-data` (for uploading `profilePicture`)

**Request Body (JSON Example):**
```json
{
  "bio": "Senior Node.js & Cloud Architect",
  "profilePicture": "https://example.com/avatars/john-v2.png"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Profile updated successfully.",
  "user": {
    "id": "674a1f2c9d1b4e0012ab3456",
    "username": "johndoe",
    "email": "john@example.com",
    "bio": "Senior Node.js & Cloud Architect",
    "profilePicture": "https://example.com/avatars/john-v2.png",
    "createdAt": "2026-09-01T10:00:00.000Z",
    "updatedAt": "2026-09-01T10:15:00.000Z"
  }
}
```

---

## 3. Blog CRUD Endpoints

### 3.1 Create Post
- **Method & Route:** `POST /api/posts`
- **Auth Required:** Yes (`Authorization: Bearer <token>`)
- **Content-Type:** `application/json` or `multipart/form-data` (use `image` file field for image upload; `tags` can be an array in JSON or comma-separated string in form-data)

**Request Body (JSON Example):**
```json
{
  "title": "Building Secure REST APIs with Express and JWT",
  "description": "In this guide, we walk through MongoDB schema design, bcrypt hashing, and stateless JWT authentication with logout blacklisting.",
  "tags": ["nodejs", "express", "jwt", "mongodb"],
  "image": "https://example.com/images/jwt-guide.png"
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Post created successfully.",
  "post": {
    "_id": "674a201d9d1b4e0012ab7890",
    "title": "Building Secure REST APIs with Express and JWT",
    "image": "https://example.com/images/jwt-guide.png",
    "description": "In this guide, we walk through MongoDB schema design, bcrypt hashing, and stateless JWT authentication with logout blacklisting.",
    "tags": ["nodejs", "express", "jwt", "mongodb"],
    "author": {
      "_id": "674a1f2c9d1b4e0012ab3456",
      "username": "johndoe",
      "email": "john@example.com",
      "bio": "Senior Node.js & Cloud Architect",
      "profilePicture": "https://example.com/avatars/john-v2.png"
    },
    "publishedAt": "2026-09-01T10:20:00.000Z",
    "createdAt": "2026-09-01T10:20:00.000Z",
    "updatedAt": "2026-09-01T10:20:00.000Z"
  }
}
```

---

### 3.2 Read All Posts (with Optional Search & Filters)
- **Method & Route:** `GET /api/posts`
- **Auth Required:** No
- **Query Parameters:**
  - `search` — Case-insensitive keyword search across `title`, `description`, and `tags`
  - `tag` — Filter by exact tag (e.g., `?tag=jwt`)
  - `author` — Filter by author ObjectId
  - `page` — Page number (default: `1`)
  - `limit` — Items per page (default: `10`, max: `100`)

**Example Request:**
`GET /api/posts?search=JWT&tag=nodejs&page=1&limit=10`

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "count": 1,
  "pagination": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  },
  "posts": [
    {
      "_id": "674a201d9d1b4e0012ab7890",
      "title": "Building Secure REST APIs with Express and JWT",
      "image": "https://example.com/images/jwt-guide.png",
      "description": "In this guide, we walk through MongoDB schema design, bcrypt hashing, and stateless JWT authentication with logout blacklisting.",
      "tags": ["nodejs", "express", "jwt", "mongodb"],
      "author": {
        "_id": "674a1f2c9d1b4e0012ab3456",
        "username": "johndoe",
        "bio": "Senior Node.js & Cloud Architect",
        "profilePicture": "https://example.com/avatars/john-v2.png"
      },
      "publishedAt": "2026-09-01T10:20:00.000Z",
      "createdAt": "2026-09-01T10:20:00.000Z",
      "updatedAt": "2026-09-01T10:20:00.000Z"
    }
  ]
}
```

---

### 3.3 Read Single Post
- **Method & Route:** `GET /api/posts/:id`
- **Auth Required:** No

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "post": {
    "_id": "674a201d9d1b4e0012ab7890",
    "title": "Building Secure REST APIs with Express and JWT",
    "image": "https://example.com/images/jwt-guide.png",
    "description": "In this guide, we walk through MongoDB schema design, bcrypt hashing, and stateless JWT authentication with logout blacklisting.",
    "tags": ["nodejs", "express", "jwt", "mongodb"],
    "author": {
      "_id": "674a1f2c9d1b4e0012ab3456",
      "username": "johndoe",
      "bio": "Senior Node.js & Cloud Architect",
      "profilePicture": "https://example.com/avatars/john-v2.png"
    },
    "publishedAt": "2026-09-01T10:20:00.000Z",
    "createdAt": "2026-09-01T10:20:00.000Z",
    "updatedAt": "2026-09-01T10:20:00.000Z"
  }
}
```

---

### 3.4 Update Post
- **Method & Route:** `PUT /api/posts/:id` or `PATCH /api/posts/:id`
- **Auth Required:** Yes (must be the post's author)
- **Content-Type:** `application/json` or `multipart/form-data`

**Request Body (JSON Example):**
```json
{
  "title": "Building Secure REST APIs with Express and JWT (Updated)",
  "tags": ["nodejs", "security", "jwt"]
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Post updated successfully.",
  "post": {
    "_id": "674a201d9d1b4e0012ab7890",
    "title": "Building Secure REST APIs with Express and JWT (Updated)",
    "image": "https://example.com/images/jwt-guide.png",
    "description": "In this guide, we walk through MongoDB schema design, bcrypt hashing, and stateless JWT authentication with logout blacklisting.",
    "tags": ["nodejs", "security", "jwt"],
    "author": {
      "_id": "674a1f2c9d1b4e0012ab3456",
      "username": "johndoe",
      "bio": "Senior Node.js & Cloud Architect",
      "profilePicture": "https://example.com/avatars/john-v2.png"
    },
    "publishedAt": "2026-09-01T10:20:00.000Z",
    "createdAt": "2026-09-01T10:20:00.000Z",
    "updatedAt": "2026-09-01T10:30:00.000Z"
  }
}
```

---

### 3.5 Delete Post
- **Method & Route:** `DELETE /api/posts/:id`
- **Auth Required:** Yes (must be the post's author)

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Post deleted successfully."
}
```

---

## 4. Error Responses & HTTP Status Codes

All error responses share a consistent structure:
```json
{
  "success": false,
  "message": "Human-readable error explanation",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    }
  ]
}
```
*(Note: `errors` is included on schema validation failures.)*

| HTTP Status | Meaning | Example Triggers & Messages |
|---|---|---|
| `400 Bad Request` | Missing/invalid input or malformed ID/file | `"Username, email, and password are required."`, `"Title and description are required."`, `"Validation failed"`, `"Invalid post ID format."`, `"Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed."`, `"Uploaded file is too large. Maximum allowed size is 5 MB."` |
| `401 Unauthorized` | Missing, invalid, expired, or logged-out JWT, or bad login | `"Authentication required. Please provide a valid JWT token."`, `"Invalid credentials."`, `"Invalid JWT token."`, `"JWT token has expired. Please log in again."`, `"Token has been invalidated. Please log in again."` |
| `403 Forbidden` | Authenticated user lacks ownership | `"Forbidden: you can only update your own posts."`, `"Forbidden: you can only delete your own posts."` |
| `404 Not Found` | Resource or route does not exist | `"Post not found."`, `"User not found."`, `"Route not found: GET /api/unknown"` |
| `409 Conflict` | Unique constraint violation | `"A user with that email already exists."`, `"A user with that username already exists."`, `"Username is already taken."` |
| `500 Internal Server Error` | Unexpected server failure | `"Internal Server Error"` |
