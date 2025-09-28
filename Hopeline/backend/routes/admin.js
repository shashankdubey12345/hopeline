const express = require('express');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { User, Chat, Booking, PeerPost, Screening, AdminLog, Setting } = require('../models');

const router = express.Router();

// Apply admin authentication to all routes
router.use(authenticateToken);
router.use(requireRole('admin'));

// Get system overview/dashboard stats
router.get('/dashboard', async (req, res) => {
  try {
    // Get user statistics
    const userStats = await User.getUserStats();
    
    // Get chat statistics
    const chatStats = await Chat.getChatStats();
    
    // Get booking statistics
    const totalBookings = await Booking.count();
    const pendingBookings = await Booking.count({ status: 'pending' });
    
    // Get peer post statistics
    const totalPosts = await PeerPost.count();
    const flaggedPosts = await PeerPost.count({ is_flagged: 1 });
    
    // Get screening statistics
    const totalScreenings = await Screening.count();
    const elevatedScreenings = await Screening.count({ severity_level: 'elevated' });

    res.json({
      success: true,
      data: {
        users: userStats,
        chats: chatStats,
        bookings: {
          total: totalBookings,
          pending: pendingBookings,
          completed: await Booking.count({ status: 'completed' })
        },
        peerSupport: {
          totalPosts,
          flaggedPosts,
          activePosts: await PeerPost.count({ is_active: 1 })
        },
        screenings: {
          total: totalScreenings,
          elevated: elevatedScreenings,
          followUpNeeded: await Screening.count({ follow_up_needed: 1 })
        }
      }
    });

  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({
      error: 'Failed to fetch dashboard data',
      message: 'Unable to retrieve system statistics'
    });
  }
});

// Get recent activity logs
router.get('/logs', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const logs = await AdminLog.findAll({}, limit);

    // Parse JSON details
    const processedLogs = logs.map(log => ({
      ...log,
      details: log.details ? JSON.parse(log.details) : null
    }));

    res.json({
      success: true,
      data: {
        logs: processedLogs,
        count: processedLogs.length
      }
    });

  } catch (error) {
    console.error('Error fetching admin logs:', error);
    res.status(500).json({
      error: 'Failed to fetch activity logs',
      message: 'Unable to retrieve admin activity logs'
    });
  }
});

// Log admin action
router.post('/log', async (req, res) => {
  try {
    const { action, targetType, targetId, details } = req.body;
    
    await AdminLog.logAction(
      req.user.id,
      action,
      details || {},
      targetType,
      targetId,
      req.ip
    );

    res.json({
      success: true,
      message: 'Action logged successfully'
    });

  } catch (error) {
    console.error('Error logging admin action:', error);
    res.status(500).json({
      error: 'Failed to log action',
      message: 'Unable to log admin action'
    });
  }
});

// Get all users (with pagination)
router.get('/users', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const offset = (page - 1) * limit;

    const users = await User.findAll({}, limit, offset);
    const totalUsers = await User.count();

    // Sanitize user data
    const sanitizedUsers = users.map(user => User.sanitizeUser(user));

    res.json({
      success: true,
      data: {
        users: sanitizedUsers,
        pagination: {
          page,
          limit,
          total: totalUsers,
          pages: Math.ceil(totalUsers / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      error: 'Failed to fetch users',
      message: 'Unable to retrieve user list'
    });
  }
});

// Update user status (activate/deactivate)
router.put('/users/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'The user you\'re trying to update doesn\'t exist'
      });
    }

    // Prevent deactivating other admins
    if (user.role === 'admin' && !isActive && user.id !== req.user.id) {
      return res.status(403).json({
        error: 'Cannot deactivate admin',
        message: 'You cannot deactivate other administrator accounts'
      });
    }

    await User.update(id, { is_active: isActive ? 1 : 0 });

    // Log the action
    await AdminLog.logAction(
      req.user.id,
      isActive ? 'activate_user' : 'deactivate_user',
      { userId: id, userEmail: user.email },
      'user',
      id,
      req.ip
    );

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`
    });

  } catch (error) {
    console.error('Error updating user status:', error);
    res.status(500).json({
      error: 'Failed to update user status',
      message: 'Unable to update user status'
    });
  }
});

// Get all bookings (with pagination)
router.get('/bookings', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const offset = (page - 1) * limit;

    const bookings = await Booking.findAll({}, limit, offset);
    const totalBookings = await Booking.count();

    res.json({
      success: true,
      data: {
        bookings,
        pagination: {
          page,
          limit,
          total: totalBookings,
          pages: Math.ceil(totalBookings / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({
      error: 'Failed to fetch bookings',
      message: 'Unable to retrieve booking list'
    });
  }
});

// Get system settings
router.get('/settings', async (req, res) => {
  try {
    const settings = await Setting.findAll({});
    
    res.json({
      success: true,
      data: {
        settings
      }
    });

  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({
      error: 'Failed to fetch settings',
      message: 'Unable to retrieve system settings'
    });
  }
});

// Update system setting
router.put('/settings/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;

    await Setting.setSetting(key, value, req.user.id);

    // Log the action
    await AdminLog.logAction(
      req.user.id,
      'update_setting',
      { setting: key, newValue: value },
      'setting',
      null,
      req.ip
    );

    res.json({
      success: true,
      message: 'Setting updated successfully'
    });

  } catch (error) {
    console.error('Error updating setting:', error);
    res.status(500).json({
      error: 'Failed to update setting',
      message: 'Unable to update system setting'
    });
  }
});

// Get flagged posts for moderation
router.get('/flagged-posts', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const flaggedPosts = await PeerPost.findAll({ is_flagged: 1 }, limit);

    res.json({
      success: true,
      data: {
        posts: flaggedPosts,
        count: flaggedPosts.length
      }
    });

  } catch (error) {
    console.error('Error fetching flagged posts:', error);
    res.status(500).json({
      error: 'Failed to fetch flagged posts',
      message: 'Unable to retrieve flagged posts'
    });
  }
});

// Moderate a post (approve/remove)
router.put('/posts/:id/moderate', async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // 'approve' or 'remove'

    const post = await PeerPost.findById(id);
    if (!post) {
      return res.status(404).json({
        error: 'Post not found',
        message: 'The post you\'re trying to moderate doesn\'t exist'
      });
    }

    if (action === 'approve') {
      await PeerPost.update(id, { is_flagged: 0, is_active: 1 });
    } else if (action === 'remove') {
      await PeerPost.update(id, { is_active: 0 });
    } else {
      return res.status(400).json({
        error: 'Invalid action',
        message: 'Action must be either "approve" or "remove"'
      });
    }

    // Log the action
    await AdminLog.logAction(
      req.user.id,
      `moderate_post_${action}`,
      { postId: id, postContent: post.message.substring(0, 100) },
      'post',
      id,
      req.ip
    );

    res.json({
      success: true,
      message: `Post ${action}d successfully`
    });

  } catch (error) {
    console.error('Error moderating post:', error);
    res.status(500).json({
      error: 'Failed to moderate post',
      message: 'Unable to moderate the post'
    });
  }
});

// Clear system data (for development/testing)
router.delete('/clear-data', async (req, res) => {
  try {
    const { dataType } = req.body; // 'chats', 'posts', 'bookings', 'screenings', or 'all'

    let deletedCounts = {};

    if (dataType === 'chats' || dataType === 'all') {
      const chatResult = await Chat.db.run('DELETE FROM chat_messages');
      deletedCounts.chats = chatResult.changes;
    }

    if (dataType === 'posts' || dataType === 'all') {
      const postResult = await PeerPost.db.run('DELETE FROM peer_posts');
      deletedCounts.posts = postResult.changes;
    }

    if (dataType === 'bookings' || dataType === 'all') {
      const bookingResult = await Booking.db.run('DELETE FROM bookings');
      deletedCounts.bookings = bookingResult.changes;
    }

    if (dataType === 'screenings' || dataType === 'all') {
      const screeningResult = await Screening.db.run('DELETE FROM screenings');
      deletedCounts.screenings = screeningResult.changes;
    }

    // Log the action
    await AdminLog.logAction(
      req.user.id,
      'clear_data',
      { dataType, deletedCounts },
      'system',
      null,
      req.ip
    );

    res.json({
      success: true,
      message: 'Data cleared successfully',
      data: {
        deletedCounts
      }
    });

  } catch (error) {
    console.error('Error clearing data:', error);
    res.status(500).json({
      error: 'Failed to clear data',
      message: 'Unable to clear system data'
    });
  }
});

module.exports = router;
