const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { Chat } = require('../models');
const { optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Simple chatbot response generator
const generateBotResponse = (userMessage) => {
  const message = userMessage.toLowerCase();
  
  // Crisis/emergency detection
  if (message.includes('kill') || message.includes('suicide') || message.includes('end it all') || 
      message.includes('hurt myself') || message.includes('don\'t want to live')) {
    return {
      message: "I'm really concerned about what you're going through. You deserve immediate support. Please use the SOS button on the website for crisis resources, or call 988 (US) or your local emergency services right away.",
      metadata: { priority: 'crisis', requiresFollowup: true }
    };
  }

  // Anxiety responses
  if (message.includes('anxious') || message.includes('anxiety') || message.includes('panic') || message.includes('worried')) {
    const responses = [
      "I understand anxiety can feel overwhelming. Try the 5-4-3-2-1 grounding technique: Name 5 things you see, 4 you feel, 3 you hear, 2 you smell, 1 you taste.",
      "Anxiety is challenging, but you're not alone. Take slow, deep breaths - inhale for 4 counts, hold for 4, exhale for 6. How are you feeling right now?",
      "When anxiety hits, remember: this feeling is temporary. Try focusing on your breath or doing some gentle stretching. What usually helps you feel calmer?"
    ];
    return {
      message: responses[Math.floor(Math.random() * responses.length)],
      metadata: { category: 'anxiety', sentiment: 'supportive' }
    };
  }

  // Depression/mood responses
  if (message.includes('depressed') || message.includes('sad') || message.includes('hopeless') || 
      message.includes('down') || message.includes('empty')) {
    const responses = [
      "I hear that you're struggling, and I want you to know that your feelings are valid. Even small steps can help - try going outside for a few minutes or calling someone you care about.",
      "Depression can make everything feel heavy. Remember that you matter, and this difficult time won't last forever. What's one tiny thing that might bring you a moment of peace today?",
      "It takes courage to reach out when you're feeling down. Consider talking to a trusted friend or looking into professional support. You deserve care and help."
    ];
    return {
      message: responses[Math.floor(Math.random() * responses.length)],
      metadata: { category: 'mood', sentiment: 'empathetic' }
    };
  }

  // Sleep issues
  if (message.includes('sleep') || message.includes('insomnia') || message.includes('tired')) {
    return {
      message: "Sleep troubles can affect everything. Try creating a calming bedtime routine: dim lights 30 minutes before bed, avoid screens, and consider some gentle breathing exercises. What time do you usually try to sleep?",
      metadata: { category: 'sleep', sentiment: 'helpful' }
    };
  }

  // Breathing/relaxation
  if (message.includes('breath') || message.includes('relax') || message.includes('calm')) {
    return {
      message: "Let's breathe together: Inhale slowly for 4 counts... hold for 4... now exhale gently for 6. Feel your shoulders drop and your body relax. How does that feel?",
      metadata: { category: 'relaxation', sentiment: 'calming' }
    };
  }

  // Stress responses
  if (message.includes('stress') || message.includes('overwhelmed') || message.includes('pressure')) {
    return {
      message: "Stress can feel overwhelming, but you're taking a positive step by talking about it. Try breaking down what's bothering you into smaller pieces. What's the most pressing thing on your mind right now?",
      metadata: { category: 'stress', sentiment: 'supportive' }
    };
  }

  // Positive responses
  if (message.includes('better') || message.includes('good') || message.includes('thanks') || message.includes('helped')) {
    return {
      message: "I'm so glad to hear that! It's wonderful that you're taking care of yourself. Keep up the positive momentum. Is there anything else I can help you with today?",
      metadata: { category: 'positive', sentiment: 'encouraging' }
    };
  }

  // Default supportive responses
  const defaultResponses = [
    "I'm here to listen and support you. Can you tell me more about what you're experiencing?",
    "Thank you for sharing with me. What would be most helpful for you right now?",
    "I hear you, and your feelings are important. What's been on your mind lately?",
    "It sounds like you're going through something difficult. I'm here to help in whatever way I can.",
    "You're not alone in this. What kind of support would feel most helpful today?"
  ];

  return {
    message: defaultResponses[Math.floor(Math.random() * defaultResponses.length)],
    metadata: { category: 'general', sentiment: 'supportive' }
  };
};

// Get messages for a session
router.get('/messages/:sessionId', optionalAuth, [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { sessionId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    const messages = await Chat.getSessionMessages(sessionId, limit);

    res.json({
      success: true,
      data: {
        messages,
        sessionId,
        count: messages.length
      }
    });

  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({
      error: 'Failed to fetch messages',
      message: 'Unable to retrieve chat messages'
    });
  }
});

// Send a message and get bot response
router.post('/message', optionalAuth, [
  body('message')
    .isString()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters'),
  body('sessionId')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Session ID must be a valid string')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { message, sessionId: providedSessionId } = req.body;
    const sessionId = providedSessionId || uuidv4();
    const userId = req.user ? req.user.id : null;

    // Save user message
    const userMessage = await Chat.addMessage({
      user_id: userId,
      session_id: sessionId,
      role: 'user',
      message: message.trim(),
      metadata: {
        timestamp: new Date().toISOString(),
        userAgent: req.headers['user-agent'],
        ip: req.ip
      }
    });

    // Generate bot response
    const botResponseData = generateBotResponse(message);
    
    // Save bot response
    const botMessage = await Chat.addMessage({
      user_id: userId,
      session_id: sessionId,
      role: 'bot',
      message: botResponseData.message,
      metadata: {
        ...botResponseData.metadata,
        responseTime: new Date().toISOString(),
        triggeredBy: userMessage.id
      }
    });

    res.json({
      success: true,
      data: {
        userMessage,
        botMessage,
        sessionId
      }
    });

  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      error: 'Failed to send message',
      message: 'Unable to process your message'
    });
  }
});

// Clear session messages
router.delete('/session/:sessionId', optionalAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // Only allow users to clear their own sessions or anonymous sessions
    if (req.user) {
      // For authenticated users, verify they own some messages in this session
      const userMessages = await Chat.getUserMessages(req.user.id, 1);
      const hasMessagesInSession = userMessages.some(msg => msg.session_id === sessionId);
      
      if (!hasMessagesInSession) {
        return res.status(403).json({
          error: 'Access denied',
          message: 'You can only clear your own chat sessions'
        });
      }
    }

    const deletedCount = await Chat.deleteSessionMessages(sessionId);

    res.json({
      success: true,
      message: 'Session cleared successfully',
      data: {
        deletedMessages: deletedCount,
        sessionId
      }
    });

  } catch (error) {
    console.error('Error clearing session:', error);
    res.status(500).json({
      error: 'Failed to clear session',
      message: 'Unable to clear chat session'
    });
  }
});

// Get user's chat history (authenticated users only)
router.get('/history', optionalAuth, [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('Limit must be between 1 and 200')
], async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please log in to view chat history'
      });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const limit = parseInt(req.query.limit) || 100;
    const messages = await Chat.getUserMessages(req.user.id, limit);

    // Group messages by session
    const sessionGroups = {};
    messages.forEach(msg => {
      if (!sessionGroups[msg.session_id]) {
        sessionGroups[msg.session_id] = [];
      }
      sessionGroups[msg.session_id].push(msg);
    });

    res.json({
      success: true,
      data: {
        messages,
        sessionGroups,
        totalMessages: messages.length
      }
    });

  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({
      error: 'Failed to fetch chat history',
      message: 'Unable to retrieve your chat history'
    });
  }
});

// Get chat statistics (for dashboard)
router.get('/stats', async (req, res) => {
  try {
    const stats = await Chat.getChatStats();
    
    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Error fetching chat stats:', error);
    res.status(500).json({
      error: 'Failed to fetch chat statistics',
      message: 'Unable to retrieve chat statistics'
    });
  }
});

// Analyze session sentiment (for insights)
router.get('/sentiment/:sessionId', optionalAuth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const analysis = await Chat.analyzeSentiment(sessionId);

    res.json({
      success: true,
      data: {
        sessionId,
        ...analysis
      }
    });

  } catch (error) {
    console.error('Error analyzing sentiment:', error);
    res.status(500).json({
      error: 'Failed to analyze sentiment',
      message: 'Unable to analyze conversation sentiment'
    });
  }
});

module.exports = router;
