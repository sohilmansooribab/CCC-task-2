const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Blog Platform & JWT Authentication REST API',
      version: '1.0.0',
      description:
        'RESTful API built with Node.js, Express, MongoDB, and JWT authentication for user management and blog CRUD operations.',
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Local Development Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT token obtained from /api/auth/signup or /api/auth/login.',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', example: '674a1f2c9d1b4e0012ab3456' },
            username: { type: 'string', example: 'johndoe' },
            email: { type: 'string', example: 'john@example.com' },
            bio: { type: 'string', example: 'Full-stack developer and tech writer.' },
            profilePicture: { type: 'string', example: '/uploads/profilePicture-1732812345.png' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        AuthResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: 'Logged in successfully.' },
            token: {
              type: 'string',
              example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
            },
            user: { $ref: '#/components/schemas/User' },
          },
        },
        ProfileUpdateInput: {
          type: 'object',
          properties: {
            username: { type: 'string', example: 'john_updated' },
            email: { type: 'string', example: 'john.new@example.com' },
            bio: { type: 'string', example: 'Updated bio about Node.js and MongoDB.' },
            profilePicture: { type: 'string', example: 'https://example.com/avatar.png' },
            password: { type: 'string', format: 'password', example: 'NewSecret123!' },
          },
        },
        Post: {
          type: 'object',
          properties: {
            _id: { type: 'string', example: '674a201d9d1b4e0012ab7890' },
            title: { type: 'string', example: 'Getting Started with REST APIs' },
            image: { type: 'string', example: '/uploads/image-1732812345.png' },
            description: {
              type: 'string',
              example: 'This article covers Express, Mongoose, and JWT authentication.',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              example: ['nodejs', 'express', 'jwt'],
            },
            author: { $ref: '#/components/schemas/User' },
            publishedAt: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        PostInput: {
          type: 'object',
          required: ['title', 'description'],
          properties: {
            title: { type: 'string', example: 'Getting Started with REST APIs' },
            description: {
              type: 'string',
              example: 'This article covers Express, Mongoose, and JWT authentication.',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              example: ['nodejs', 'express', 'jwt'],
            },
            image: {
              type: 'string',
              example: 'https://example.com/cover.png',
            },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string', example: 'Invalid credentials.' },
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: { type: 'string' },
                  message: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  },
  apis: [path.join(__dirname, '../routes/*.js').replace(/\\/g, '/')],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
