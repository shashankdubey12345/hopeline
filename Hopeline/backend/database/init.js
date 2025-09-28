const database = require('./connection');

const createTables = async () => {
  try {
    await database.connect();

    // Users table
    await database.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username VARCHAR(50) UNIQUE,
        email VARCHAR(100) UNIQUE,
        password_hash TEXT NOT NULL,
        display_name VARCHAR(100),
        role VARCHAR(20) DEFAULT 'user', -- 'user', 'admin', 'counselor'
        is_active BOOLEAN DEFAULT 1,
        last_login DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // User sessions for JWT blacklisting
    await database.run(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Chat messages
    await database.run(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        session_id TEXT NOT NULL,
        role VARCHAR(10) NOT NULL, -- 'user', 'bot'
        message TEXT NOT NULL,
        metadata JSON, -- Additional context, sentiment analysis, etc.
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Resources (dynamic and manageable by admins)
    await database.run(`
      CREATE TABLE IF NOT EXISTS resources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        category VARCHAR(100) NOT NULL,
        tags JSON, -- Array of tags
        content TEXT, -- Full content or quick tips
        external_link TEXT,
        is_featured BOOLEAN DEFAULT 0,
        is_active BOOLEAN DEFAULT 1,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Peer support posts
    await database.run(`
      CREATE TABLE IF NOT EXISTS peer_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        session_id TEXT, -- For anonymous users
        alias VARCHAR(50),
        message TEXT NOT NULL,
        is_flagged BOOLEAN DEFAULT 0,
        flag_count INTEGER DEFAULT 0,
        is_anonymous BOOLEAN DEFAULT 1,
        is_active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Post reactions/support
    await database.run(`
      CREATE TABLE IF NOT EXISTS peer_reactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER,
        session_id TEXT,
        reaction_type VARCHAR(20) DEFAULT 'support', -- 'support', 'flag'
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES peer_posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Counseling bookings
    await database.run(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        session_id TEXT,
        alias VARCHAR(50),
        focus_area VARCHAR(100) NOT NULL,
        preferred_date DATE NOT NULL,
        preferred_time TIME NOT NULL,
        contact_method VARCHAR(50) NOT NULL,
        notes TEXT,
        status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'confirmed', 'completed', 'cancelled'
        counselor_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (counselor_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Mental health screenings
    await database.run(`
      CREATE TABLE IF NOT EXISTS screenings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        session_id TEXT,
        screening_type VARCHAR(50) DEFAULT 'general', -- 'general', 'anxiety', 'depression'
        questions JSON NOT NULL, -- Array of question IDs and values
        answers JSON NOT NULL, -- Array of answers
        total_score INTEGER NOT NULL,
        severity_level VARCHAR(20) NOT NULL, -- 'low', 'moderate', 'elevated'
        recommendations TEXT,
        follow_up_needed BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Admin activity logs
    await database.run(`
      CREATE TABLE IF NOT EXISTS admin_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER NOT NULL,
        action VARCHAR(100) NOT NULL,
        target_type VARCHAR(50), -- 'user', 'post', 'booking', etc.
        target_id INTEGER,
        details JSON,
        ip_address VARCHAR(45),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // System settings
    await database.run(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key VARCHAR(100) UNIQUE NOT NULL,
        value TEXT,
        description TEXT,
        updated_by INTEGER,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Create indexes for better performance
    await database.run('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_messages(session_id)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_id)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_peer_posts_active ON peer_posts(is_active)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(preferred_date)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_screenings_user ON screenings(user_id)');
    await database.run('CREATE INDEX IF NOT EXISTS idx_admin_logs_action ON admin_logs(action)');

    // Insert default resources
    await seedDefaultResources();

    // Insert default admin user
    await seedDefaultAdmin();

    // Insert default settings
    await seedDefaultSettings();

    console.log('✅ Database tables created and seeded successfully');
  } catch (error) {
    console.error('❌ Error creating database tables:', error);
    throw error;
  }
};

const seedDefaultResources = async () => {
  const resources = [
    {
      title: 'Understanding Anxiety',
      description: 'Comprehensive guide to managing anxiety and panic attacks',
      category: 'Anxiety',
      tags: JSON.stringify(['anxiety', 'panic', 'breathing', 'grounding']),
      content: 'Try the 5-4-3-2-1 grounding technique: Name 5 things you see, 4 you feel, 3 you hear, 2 you smell, 1 you taste.',
      external_link: 'https://www.anxiety.org/',
      is_featured: 1
    },
    {
      title: 'Mood Enhancement Strategies',
      description: 'Evidence-based techniques to improve daily mood and outlook',
      category: 'Mood',
      tags: JSON.stringify(['mood', 'depression', 'activities', 'behavioral']),
      content: 'Engage in one small positive activity daily: take a walk, call a friend, or practice gratitude.',
      external_link: 'https://www.mind.org.uk/',
      is_featured: 1
    },
    {
      title: 'Sleep Hygiene Guide',
      description: 'Improve your sleep quality with proven methods',
      category: 'Sleep',
      tags: JSON.stringify(['sleep', 'insomnia', 'routine', 'hygiene']),
      content: 'Maintain a consistent sleep schedule and create a relaxing 30-minute wind-down routine.',
      external_link: 'https://www.sleepfoundation.org/',
      is_featured: 1
    },
    {
      title: 'Mindfulness Fundamentals',
      description: 'Basic mindfulness practices for daily stress management',
      category: 'Mindfulness',
      tags: JSON.stringify(['mindfulness', 'meditation', 'present', 'awareness']),
      content: 'Try a 5-minute breathing meditation: Focus on your breath, notice when your mind wanders, gently return attention to breathing.',
      external_link: 'https://www.mindful.org/',
      is_featured: 0
    },
    {
      title: 'Crisis Resources',
      description: 'Immediate help and crisis intervention contacts',
      category: 'Crisis',
      tags: JSON.stringify(['crisis', 'emergency', 'suicide', 'help']),
      content: 'If you\'re in immediate danger, call 911. For crisis support: 988 Suicide & Crisis Lifeline (US) or your local emergency services.',
      external_link: 'https://988lifeline.org/',
      is_featured: 1
    }
  ];

  for (const resource of resources) {
    const existing = await database.get('SELECT id FROM resources WHERE title = ?', [resource.title]);
    if (!existing) {
      await database.run(`
        INSERT INTO resources (title, description, category, tags, content, external_link, is_featured)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [resource.title, resource.description, resource.category, resource.tags, resource.content, resource.external_link, resource.is_featured]);
    }
  }
};

const seedDefaultAdmin = async () => {
  const bcrypt = require('bcryptjs');
  const defaultAdminExists = await database.get('SELECT id FROM users WHERE role = ?', ['admin']);
  
  if (!defaultAdminExists) {
    const hashedPassword = await bcrypt.hash('admin123', 12);
    await database.run(`
      INSERT INTO users (username, email, password_hash, display_name, role)
      VALUES (?, ?, ?, ?, ?)
    `, ['admin', 'admin@hopeline.org', hashedPassword, 'Hopeline Administrator', 'admin']);
    console.log('🔑 Default admin user created: admin@hopeline.org / admin123');
  }
};

const seedDefaultSettings = async () => {
  const settings = [
    { key: 'maintenance_mode', value: 'false', description: 'Enable/disable maintenance mode' },
    { key: 'max_peer_posts', value: '50', description: 'Maximum number of peer posts to display' },
    { key: 'allow_anonymous_chat', value: 'true', description: 'Allow anonymous users to chat' },
    { key: 'require_screening', value: 'false', description: 'Require screening before booking' },
    { key: 'auto_flag_threshold', value: '3', description: 'Number of flags before auto-hiding post' }
  ];

  for (const setting of settings) {
    const existing = await database.get('SELECT id FROM settings WHERE key = ?', [setting.key]);
    if (!existing) {
      await database.run(`
        INSERT INTO settings (key, value, description)
        VALUES (?, ?, ?)
      `, [setting.key, setting.value, setting.description]);
    }
  }
};

// Run initialization if called directly
if (require.main === module) {
  createTables()
    .then(() => {
      console.log('Database initialization completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database initialization failed:', error);
      process.exit(1);
    });
}

module.exports = { createTables };
