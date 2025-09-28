# Hopeline Backend API

A comprehensive backend API for the Hopeline mental health support platform, providing secure endpoints for chat, peer support, booking, screening, and administrative functions.

## Features

- 🔐 **Authentication & Authorization** - JWT-based auth with role management
- 💬 **Chat System** - Real-time mental health support chatbot
- 🤝 **Peer Support** - Community message board with moderation
- 📅 **Counseling Booking** - Schedule and manage therapy sessions
- 📋 **Mental Health Screening** - Standardized assessment tools
- 👥 **Resource Management** - Curated mental health resources
- ⚙️ **Admin Dashboard** - System management and monitoring
- 🗄️ **SQLite Database** - Persistent data storage
- 🔒 **Security** - Rate limiting, input validation, CORS protection

## Quick Start

### Installation

1. Install dependencies:
```bash
cd backend
npm install
```

2. Initialize the database:
```bash
npm run init-db
```

3. Start the development server:
```bash
npm run dev
```

The API will be available at `http://localhost:3001`

### Default Admin Account

- Email: `admin@hopeline.org`
- Password: `admin123`

## API Endpoints

### Health Check
- `GET /api/health` - Server health status

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get current user profile
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/change-password` - Change password
- `GET /api/auth/verify` - Verify JWT token

### Chat System
- `POST /api/chat/message` - Send message and get bot response
- `GET /api/chat/messages/:sessionId` - Get session messages
- `DELETE /api/chat/session/:sessionId` - Clear session
- `GET /api/chat/history` - Get user chat history (auth required)
- `GET /api/chat/stats` - Get chat statistics

### Resources
- `GET /api/resources` - Get all resources (with filtering)
- `GET /api/resources/categories` - Get resource categories
- `GET /api/resources/:id` - Get specific resource

### Peer Support
- `GET /api/peer/posts` - Get peer support posts
- `POST /api/peer/posts` - Create new post
- `POST /api/peer/posts/:id/react` - Send kindness reaction
- `POST /api/peer/posts/:id/flag` - Flag inappropriate content
- `DELETE /api/peer/posts/:id` - Delete own post (auth required)

### Booking System
- `POST /api/booking` - Create counseling booking
- `GET /api/booking/my-bookings` - Get user's bookings (auth required)
- `PUT /api/booking/:id/status` - Update booking status
- `DELETE /api/booking/:id` - Cancel booking
- `GET /api/booking/stats` - Get booking statistics

### Mental Health Screening
- `POST /api/screening/submit` - Submit screening responses
- `GET /api/screening/history` - Get screening history (auth required)
- `GET /api/screening/latest` - Get latest screening result (auth required)
- `GET /api/screening/stats` - Get screening statistics

### Admin Panel (Admin Role Required)
- `GET /api/admin/dashboard` - System overview statistics
- `GET /api/admin/users` - Get all users with pagination
- `PUT /api/admin/users/:id/status` - Activate/deactivate user
- `GET /api/admin/bookings` - Get all bookings with pagination
- `GET /api/admin/flagged-posts` - Get flagged posts for moderation
- `PUT /api/admin/posts/:id/moderate` - Moderate posts (approve/remove)
- `GET /api/admin/settings` - Get system settings
- `PUT /api/admin/settings/:key` - Update system setting
- `GET /api/admin/logs` - Get admin activity logs
- `DELETE /api/admin/clear-data` - Clear system data (development)

## Environment Variables

Create a `.env` file in the backend directory:

```env
# Server Configuration
PORT=3001
NODE_ENV=development

# Database
DB_PATH=./database/hopeline.db

# JWT Configuration
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRES_IN=7d

# Security
BCRYPT_SALT_ROUNDS=12

# Rate Limiting
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX_REQUESTS=100

# CORS
CORS_ORIGIN=http://localhost:3000,http://127.0.0.1:5500
```

## Database Schema

The system uses SQLite with the following main tables:

- **users** - User accounts and profiles
- **chat_messages** - Chat conversations with bot
- **resources** - Mental health resources and articles
- **peer_posts** - Community support posts
- **peer_reactions** - Post reactions and flags
- **bookings** - Counseling session appointments
- **screenings** - Mental health assessments
- **admin_logs** - Administrative action logs
- **settings** - System configuration

## Security Features

- JWT token-based authentication
- bcrypt password hashing (12 salt rounds)
- Rate limiting (100 requests per 15 minutes per IP)
- Input validation and sanitization
- CORS protection
- Helmet security headers
- SQL injection protection via parameterized queries

## Development

### Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm run init-db` - Initialize database with seed data
- `npm test` - Run tests (when implemented)

### Folder Structure

```
backend/
├── src/
│   └── server.js          # Main server file
├── database/
│   ├── connection.js      # Database connection
│   ├── init.js           # Database initialization
│   └── hopeline.db       # SQLite database file
├── models/
│   ├── BaseModel.js      # Base model class
│   ├── User.js           # User model
│   ├── Chat.js           # Chat model
│   └── index.js          # Model exports
├── routes/
│   ├── auth.js           # Authentication routes
│   ├── chat.js           # Chat system routes
│   ├── resources.js      # Resource management
│   ├── peer.js           # Peer support
│   ├── booking.js        # Booking system
│   ├── screening.js      # Mental health screening
│   └── admin.js          # Admin panel
├── middleware/
│   └── auth.js           # Authentication middleware
├── config/               # Configuration files
├── utils/               # Utility functions
├── package.json
├── .env
└── README.md
```

## API Response Format

All API responses follow a consistent format:

### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {
    // Response data here
  }
}
```

### Error Response
```json
{
  "error": "Error Type",
  "message": "Human-readable error message",
  "details": [
    // Validation errors or additional details
  ]
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Support

For support with the Hopeline backend API, please:

1. Check this documentation
2. Review the error logs
3. Verify your environment configuration
4. Test with the health check endpoint

## License

MIT License - see LICENSE file for details.

---

**Important**: This is a mental health support system. Always prioritize user safety and privacy. Never store sensitive personal information in plain text, and ensure proper crisis intervention protocols are followed.
