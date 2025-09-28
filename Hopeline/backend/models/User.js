const BaseModel = require('./BaseModel');
const bcrypt = require('bcryptjs');

class User extends BaseModel {
  constructor() {
    super('users');
  }

  async findByEmail(email) {
    try {
      const result = await this.db.get('SELECT * FROM users WHERE email = ?', [email]);
      return result || null;
    } catch (error) {
      console.error('Error finding user by email:', error);
      throw error;
    }
  }

  async findByUsername(username) {
    try {
      const result = await this.db.get('SELECT * FROM users WHERE username = ?', [username]);
      return result || null;
    } catch (error) {
      console.error('Error finding user by username:', error);
      throw error;
    }
  }

  async createUser(userData) {
    try {
      // Hash password before storing
      if (userData.password) {
        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
        userData.password_hash = await bcrypt.hash(userData.password, saltRounds);
        delete userData.password; // Remove plain password
      }

      const user = await this.create(userData);
      return this.sanitizeUser(user);
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  async validatePassword(user, password) {
    try {
      return await bcrypt.compare(password, user.password_hash);
    } catch (error) {
      console.error('Error validating password:', error);
      return false;
    }
  }

  async updateLastLogin(userId) {
    try {
      await this.update(userId, { last_login: new Date().toISOString() });
    } catch (error) {
      console.error('Error updating last login:', error);
      throw error;
    }
  }

  async getUsersByRole(role) {
    try {
      return await this.findAll({ role, is_active: 1 });
    } catch (error) {
      console.error('Error finding users by role:', error);
      throw error;
    }
  }

  async deactivateUser(userId) {
    try {
      return await this.update(userId, { is_active: 0 });
    } catch (error) {
      console.error('Error deactivating user:', error);
      throw error;
    }
  }

  async changePassword(userId, newPassword) {
    try {
      const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12;
      const password_hash = await bcrypt.hash(newPassword, saltRounds);
      return await this.update(userId, { password_hash });
    } catch (error) {
      console.error('Error changing password:', error);
      throw error;
    }
  }

  // Remove sensitive data from user object
  sanitizeUser(user) {
    if (!user) return null;
    
    const { password_hash, ...sanitized } = user;
    return sanitized;
  }

  // Get user statistics
  async getUserStats() {
    try {
      const total = await this.count();
      const active = await this.count({ is_active: 1 });
      const admins = await this.count({ role: 'admin' });
      const counselors = await this.count({ role: 'counselor' });

      return {
        total,
        active,
        inactive: total - active,
        admins,
        counselors,
        users: total - admins - counselors
      };
    } catch (error) {
      console.error('Error getting user stats:', error);
      throw error;
    }
  }
}

module.exports = new User();
