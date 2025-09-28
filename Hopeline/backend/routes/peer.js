const express = require('express');
const { body, validationResult } = require('express-validator');
const { PeerPost, PeerReaction } = require('../models');
const { optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Get peer posts
router.get('/posts', optionalAuth, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const posts = await PeerPost.getActivePosts(limit);

    res.json({
      success: true,
      data: {
        posts: posts.reverse(), // Show newest first
        count: posts.length
      }
    });

  } catch (error) {
    console.error('Error fetching peer posts:', error);
    res.status(500).json({
      error: 'Failed to fetch posts',
      message: 'Unable to retrieve peer support posts'
    });
  }
});

// Create new peer post
router.post('/posts', optionalAuth, [
  body('message')
    .isString()
    .isLength({ min: 1, max: 500 })
    .withMessage('Message must be between 1 and 500 characters'),
  body('alias')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Alias must be between 1 and 50 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { message, alias } = req.body;
    const userId = req.user ? req.user.id : null;
    const sessionId = req.user ? null : uuidv4();

    const postData = {
      user_id: userId,
      session_id: sessionId,
      alias: alias || (req.user ? req.user.display_name : 'Anonymous'),
      message: message.trim(),
      is_anonymous: !req.user || alias !== req.user.display_name,
      is_active: 1
    };

    const post = await PeerPost.create(postData);

    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: {
        post
      }
    });

  } catch (error) {
    console.error('Error creating peer post:', error);
    res.status(500).json({
      error: 'Failed to create post',
      message: 'Unable to create your post'
    });
  }
});

// React to a post (send kindness)
router.post('/posts/:id/react', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user ? req.user.id : null;
    const sessionId = req.user ? null : uuidv4();

    const post = await PeerPost.findById(id);
    if (!post) {
      return res.status(404).json({
        error: 'Post not found',
        message: 'The post you\'re trying to react to doesn\'t exist'
      });
    }

    // Check if user/session already reacted
    const existingReaction = await PeerReaction.db.get(`
      SELECT id FROM peer_reactions 
      WHERE post_id = ? AND (user_id = ? OR session_id = ?) AND reaction_type = 'support'
    `, [id, userId, sessionId]);

    if (existingReaction) {
      return res.status(409).json({
        error: 'Already reacted',
        message: 'You have already sent kindness to this post'
      });
    }

    await PeerReaction.create({
      post_id: id,
      user_id: userId,
      session_id: sessionId,
      reaction_type: 'support'
    });

    res.json({
      success: true,
      message: 'Kindness sent successfully'
    });

  } catch (error) {
    console.error('Error reacting to post:', error);
    res.status(500).json({
      error: 'Failed to react',
      message: 'Unable to send reaction'
    });
  }
});

// Flag a post
router.post('/posts/:id/flag', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user ? req.user.id : null;
    const sessionId = req.user ? null : uuidv4();

    const post = await PeerPost.findById(id);
    if (!post) {
      return res.status(404).json({
        error: 'Post not found',
        message: 'The post you\'re trying to flag doesn\'t exist'
      });
    }

    // Check if user/session already flagged
    const existingFlag = await PeerReaction.db.get(`
      SELECT id FROM peer_reactions 
      WHERE post_id = ? AND (user_id = ? OR session_id = ?) AND reaction_type = 'flag'
    `, [id, userId, sessionId]);

    if (existingFlag) {
      return res.status(409).json({
        error: 'Already flagged',
        message: 'You have already flagged this post'
      });
    }

    // Add flag reaction
    await PeerReaction.create({
      post_id: id,
      user_id: userId,
      session_id: sessionId,
      reaction_type: 'flag'
    });

    // Update post flag count
    await PeerPost.flagPost(id);

    res.json({
      success: true,
      message: 'Post flagged successfully'
    });

  } catch (error) {
    console.error('Error flagging post:', error);
    res.status(500).json({
      error: 'Failed to flag post',
      message: 'Unable to flag the post'
    });
  }
});

// Delete a post (own posts only)
router.delete('/posts/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const post = await PeerPost.findById(id);

    if (!post) {
      return res.status(404).json({
        error: 'Post not found',
        message: 'The post you\'re trying to delete doesn\'t exist'
      });
    }

    // Check ownership - only allow deletion of own posts
    const canDelete = req.user && post.user_id === req.user.id;
    
    if (!canDelete) {
      return res.status(403).json({
        error: 'Access denied',
        message: 'You can only delete your own posts'
      });
    }

    await PeerPost.delete(id);

    res.json({
      success: true,
      message: 'Post deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting post:', error);
    res.status(500).json({
      error: 'Failed to delete post',
      message: 'Unable to delete the post'
    });
  }
});

module.exports = router;
