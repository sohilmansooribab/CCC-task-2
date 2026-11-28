const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const net = require('node:net');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_integration_suite';
process.env.JWT_EXPIRES_IN = '1h';

const app = require('../src/app');
const User = require('../src/models/User');
const Post = require('../src/models/Post');
const BlacklistedToken = require('../src/models/BlacklistedToken');

const TEST_MONGO_PORT = 27018;
const TEST_DB_DIR = path.join(process.cwd(), '.mongodb-test-data');
const TEST_MONGO_URI = `mongodb://127.0.0.1:${TEST_MONGO_PORT}/blog_platform_test`;

let mongodProcess = null;

const waitForPort = (port, host = '127.0.0.1', timeoutMs = 30000) =>
  new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const socket = net.createConnection({ port, host });
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - start >= timeoutMs) {
          reject(new Error(`Timed out waiting for MongoDB on port ${port}`));
        } else {
          setTimeout(check, 250);
        }
      });
    };
    check();
  });

describe('Blog Platform & JWT Authentication REST API', () => {
  before(async () => {
    fs.rmSync(TEST_DB_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    fs.mkdirSync(TEST_DB_DIR, { recursive: true });
    mongodProcess = spawn('mongod', [
      '--dbpath',
      TEST_DB_DIR,
      '--port',
      String(TEST_MONGO_PORT),
      '--bind_ip',
      '127.0.0.1',
      '--setParameter',
      'diagnosticDataCollectionEnabled=false',
    ]);

    let stderrLog = '';
    mongodProcess.stderr.on('data', (chunk) => {
      stderrLog += chunk.toString();
    });
    mongodProcess.on('error', (err) => {
      throw new Error(`Failed to spawn mongod: ${err.message}`);
    });

    try {
      await waitForPort(TEST_MONGO_PORT);
    } catch (err) {
      throw new Error(`${err.message}. stderr: ${stderrLog}`);
    }
    await mongoose.connect(TEST_MONGO_URI);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongodProcess && mongodProcess.exitCode === null) {
      mongodProcess.kill();
      await new Promise((resolve) => mongodProcess.once('exit', resolve));
    }
    try {
      fs.rmSync(TEST_DB_DIR, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
    } catch {
      // Ignore transient Windows file lock on cleanup
    }
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Post.deleteMany({}),
      BlacklistedToken.deleteMany({}),
    ]);
  });

  describe('Health & Swagger Documentation', () => {
    it('GET /health returns 200 OK', async () => {
      const res = await request(app).get('/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.status, 'ok');
    });

    it('GET /api-docs.json returns OpenAPI 3.0 specification', async () => {
      const res = await request(app).get('/api-docs.json');
      assert.equal(res.status, 200);
      assert.equal(res.body.openapi, '3.0.3');
      assert.ok(res.body.paths['/api/auth/signup']);
      assert.ok(res.body.paths['/api/auth/login']);
      assert.ok(res.body.paths['/api/auth/logout']);
      assert.ok(res.body.paths['/api/auth/profile']);
      assert.ok(res.body.paths['/api/posts']);
      assert.ok(res.body.paths['/api/posts/{id}']);
    });

    it('GET /api-docs/ serves Swagger UI HTML', async () => {
      const res = await request(app).get('/api-docs/');
      assert.equal(res.status, 200);
      assert.match(res.text, /Swagger UI/i);
    });
  });

  describe('Authentication APIs', () => {
    it('registers a user, logs in, fetches & updates profile, and invalidates token on logout', async () => {
      // 1. Signup
      const signupRes = await request(app)
        .post('/api/auth/signup')
        .send({
          username: 'alice',
          email: 'alice@example.com',
          password: 'Password123!',
          bio: 'Tech writer',
          profilePicture: 'https://example.com/alice.png',
        });

      assert.equal(signupRes.status, 201);
      assert.equal(signupRes.body.success, true);
      assert.ok(signupRes.body.token);
      assert.equal(signupRes.body.user.username, 'alice');
      assert.equal(signupRes.body.user.password, undefined);

      // Duplicate signup rejected with 409
      const dupRes = await request(app)
        .post('/api/auth/signup')
        .send({
          username: 'alice',
          email: 'alice2@example.com',
          password: 'Password123!',
        });
      assert.equal(dupRes.status, 409);

      // 2. Login
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'alice@example.com',
          password: 'Password123!',
        });

      assert.equal(loginRes.status, 200);
      assert.ok(loginRes.body.token);
      const token = loginRes.body.token;

      // Invalid password rejected with 401
      const badLoginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'alice@example.com',
          password: 'WrongPassword',
        });
      assert.equal(badLoginRes.status, 401);

      // 3. Fetch Profile
      const profileRes = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`);

      assert.equal(profileRes.status, 200);
      assert.equal(profileRes.body.user.email, 'alice@example.com');
      assert.equal(profileRes.body.user.bio, 'Tech writer');

      // 4. Update Profile
      const updateRes = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({
          bio: 'Senior API Architect',
          profilePicture: 'https://example.com/alice-new.png',
        });

      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.user.bio, 'Senior API Architect');
      assert.equal(updateRes.body.user.profilePicture, 'https://example.com/alice-new.png');

      // 5. Logout
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      assert.equal(logoutRes.status, 200);
      assert.equal(logoutRes.body.success, true);

      // 6. Reusing invalidated token must fail with 401
      const afterLogoutRes = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`);

      assert.equal(afterLogoutRes.status, 401);
      assert.match(afterLogoutRes.body.message, /invalidated/i);
    });
  });

  describe('Blog CRUD Operations', () => {
    let aliceToken;
    let bobToken;

    beforeEach(async () => {
      const aliceSignup = await request(app).post('/api/auth/signup').send({
        username: 'alice_blog',
        email: 'alice.blog@example.com',
        password: 'Password123!',
      });
      aliceToken = aliceSignup.body.token;

      const bobSignup = await request(app).post('/api/auth/signup').send({
        username: 'bob_blog',
        email: 'bob.blog@example.com',
        password: 'Password123!',
      });
      bobToken = bobSignup.body.token;
    });

    it('creates, reads, searches, updates, enforces ownership, and deletes posts', async () => {
      // Unauthenticated create fails with 401
      const unauthRes = await request(app).post('/api/posts').send({
        title: 'Unauthorized Post',
        description: 'Should not succeed without JWT token.',
      });
      assert.equal(unauthRes.status, 401);

      // Create post with multipart image upload
      const samplePng = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64'
      );

      const createRes = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${aliceToken}`)
        .field('title', 'Mastering Express & JWT')
        .field('description', 'A practical guide to building authenticated Node.js REST APIs.')
        .field('tags', 'nodejs,express,jwt')
        .attach('image', samplePng, { filename: 'cover.png', contentType: 'image/png' });

      assert.equal(createRes.status, 201);
      assert.equal(createRes.body.post.title, 'Mastering Express & JWT');
      assert.deepEqual(createRes.body.post.tags, ['nodejs', 'express', 'jwt']);
      assert.ok(createRes.body.post.publishedAt);
      assert.match(createRes.body.post.image, /^\/uploads\/image-.*\.png$/);

      const postId = createRes.body.post._id;
      const uploadedImageFilename = path.basename(createRes.body.post.image);
      const uploadedImagePath = path.join(process.cwd(), 'uploads', uploadedImageFilename);
      assert.ok(fs.existsSync(uploadedImagePath));

      // Create second post by Bob for search verification
      await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          title: 'Intro to MongoDB Indexing',
          description: 'How text and compound indexes speed up queries.',
          tags: ['mongodb', 'database'],
        });

      // Read all posts with search filter
      const searchRes = await request(app).get('/api/posts?search=Express');
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.count, 1);
      assert.equal(searchRes.body.posts[0]._id, postId);

      // Filter by tag
      const tagRes = await request(app).get('/api/posts?tag=mongodb');
      assert.equal(tagRes.status, 200);
      assert.equal(tagRes.body.count, 1);
      assert.equal(tagRes.body.posts[0].title, 'Intro to MongoDB Indexing');

      // Read single post
      const singleRes = await request(app).get(`/api/posts/${postId}`);
      assert.equal(singleRes.status, 200);
      assert.equal(singleRes.body.post.title, 'Mastering Express & JWT');

      // Bob cannot update Alice's post (403 Forbidden)
      const forbiddenUpdate = await request(app)
        .put(`/api/posts/${postId}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ title: 'Hacked Title' });
      assert.equal(forbiddenUpdate.status, 403);

      // Alice updates her post (200 OK)
      const updateRes = await request(app)
        .patch(`/api/posts/${postId}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          title: 'Mastering Express & JWT (2nd Edition)',
          tags: ['nodejs', 'security'],
        });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.post.title, 'Mastering Express & JWT (2nd Edition)');
      assert.deepEqual(updateRes.body.post.tags, ['nodejs', 'security']);

      // Bob cannot delete Alice's post (403 Forbidden)
      const forbiddenDelete = await request(app)
        .delete(`/api/posts/${postId}`)
        .set('Authorization', `Bearer ${bobToken}`);
      assert.equal(forbiddenDelete.status, 403);

      // Alice deletes her post (200 OK)
      const deleteRes = await request(app)
        .delete(`/api/posts/${postId}`)
        .set('Authorization', `Bearer ${aliceToken}`);
      assert.equal(deleteRes.status, 200);

      // Wait briefly for async unlink and confirm post is gone (404)
      const afterDeleteRes = await request(app).get(`/api/posts/${postId}`);
      assert.equal(afterDeleteRes.status, 404);
      if (fs.existsSync(uploadedImagePath)) {
        fs.unlinkSync(uploadedImagePath);
      }
    });
  });
});
