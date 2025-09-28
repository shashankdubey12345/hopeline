const User = require('./User');
const Chat = require('./Chat');
const BaseModel = require('./BaseModel');

// Create simple models for other tables using BaseModel
const Resource = new BaseModel('resources');
const PeerPost = new BaseModel('peer_posts');
const PeerReaction = new BaseModel('peer_reactions');
const Booking = new BaseModel('bookings');
const Screening = new BaseModel('screenings');
const AdminLog = new BaseModel('admin_logs');
const Setting = new BaseModel('settings');

// Extend Resource model with specific methods
Resource.findByCategory = async function(category) {
  try {
    return await this.findAll({ category, is_active: 1 });
  } catch (error) {
    console.error('Error finding resources by category:', error);
    throw error;
  }
};

Resource.getFeatured = async function() {
  try {
    return await this.findAll({ is_featured: 1, is_active: 1 });
  } catch (error) {
    console.error('Error getting featured resources:', error);
    throw error;
  }
};

// Extend PeerPost model with specific methods
PeerPost.getActivePosts = async function(limit = 50) {
  try {
    return await this.findAll({ is_active: 1 }, limit);
  } catch (error) {
    console.error('Error getting active posts:', error);
    throw error;
  }
};

PeerPost.flagPost = async function(postId) {
  try {
    const post = await this.findById(postId);
    if (!post) return null;
    
    const newFlagCount = (post.flag_count || 0) + 1;
    const updates = { 
      flag_count: newFlagCount,
      is_flagged: 1
    };
    
    // Auto-hide if flag count exceeds threshold
    if (newFlagCount >= 3) {
      updates.is_active = 0;
    }
    
    return await this.update(postId, updates);
  } catch (error) {
    console.error('Error flagging post:', error);
    throw error;
  }
};

// Extend Booking model with specific methods
Booking.getBookingsByStatus = async function(status) {
  try {
    return await this.findAll({ status });
  } catch (error) {
    console.error('Error getting bookings by status:', error);
    throw error;
  }
};

Booking.getBookingsByDate = async function(date) {
  try {
    return await this.findAll({ preferred_date: date });
  } catch (error) {
    console.error('Error getting bookings by date:', error);
    throw error;
  }
};

// Extend AdminLog for logging
AdminLog.logAction = async function(adminId, action, details = {}, targetType = null, targetId = null, ipAddress = null) {
  try {
    return await this.create({
      admin_id: adminId,
      action,
      target_type: targetType,
      target_id: targetId,
      details: JSON.stringify(details),
      ip_address: ipAddress
    });
  } catch (error) {
    console.error('Error logging admin action:', error);
    throw error;
  }
};

// Extend Setting model
Setting.getSetting = async function(key, defaultValue = null) {
  try {
    const setting = await this.db.get('SELECT value FROM settings WHERE key = ?', [key]);
    return setting ? setting.value : defaultValue;
  } catch (error) {
    console.error('Error getting setting:', error);
    return defaultValue;
  }
};

Setting.setSetting = async function(key, value, updatedBy = null) {
  try {
    const existing = await this.db.get('SELECT id FROM settings WHERE key = ?', [key]);
    
    if (existing) {
      await this.update(existing.id, { value, updated_by: updatedBy });
    } else {
      await this.create({ key, value, updated_by: updatedBy });
    }
    
    return true;
  } catch (error) {
    console.error('Error setting value:', error);
    throw error;
  }
};

module.exports = {
  User,
  Chat,
  Resource,
  PeerPost,
  PeerReaction,
  Booking,
  Screening,
  AdminLog,
  Setting,
  BaseModel
};
