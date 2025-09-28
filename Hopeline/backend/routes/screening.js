const express = require('express');
const { body, validationResult } = require('express-validator');
const { Screening } = require('../models');
const { optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Submit screening responses
router.post('/submit', optionalAuth, [
  body('answers')
    .isArray({ min: 1 })
    .withMessage('Answers array is required'),
  body('answers.*')
    .isInt({ min: 0, max: 3 })
    .withMessage('Each answer must be an integer between 0 and 3'),
  body('screeningType')
    .optional()
    .isString()
    .isIn(['general', 'anxiety', 'depression'])
    .withMessage('Screening type must be one of: general, anxiety, depression')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { answers, screeningType = 'general' } = req.body;
    const userId = req.user ? req.user.id : null;
    const sessionId = req.user ? null : uuidv4();

    // Calculate total score
    const totalScore = answers.reduce((sum, answer) => sum + parseInt(answer), 0);
    const maxScore = answers.length * 3; // Assuming max answer is 3

    // Determine severity level based on score
    let severityLevel = 'low';
    let recommendations = 'Keep up your self-care routines: regular sleep, physical activity, and social connections.';

    const scorePercentage = (totalScore / maxScore) * 100;

    if (scorePercentage >= 33 && scorePercentage < 66) {
      severityLevel = 'moderate';
      recommendations = 'Consider exploring self-help resources and talking to someone you trust. If symptoms persist, consider professional support.';
    } else if (scorePercentage >= 66) {
      severityLevel = 'elevated';
      recommendations = 'Your responses suggest you may benefit from professional support. Consider reaching out to a mental health professional. If you feel unsafe, please use the crisis resources immediately.';
    }

    // Default questions for general screening
    const defaultQuestions = [
      'Over the past 2 weeks, how often have you felt down or hopeless?',
      'Over the past 2 weeks, how often have you felt nervous or anxious?',
      'How often have sleep issues affected your day?',
      'How often have you felt overwhelmed by stress?'
    ];

    const screeningData = {
      user_id: userId,
      session_id: sessionId,
      screening_type: screeningType,
      questions: JSON.stringify(defaultQuestions),
      answers: JSON.stringify(answers),
      total_score: totalScore,
      severity_level: severityLevel,
      recommendations,
      follow_up_needed: severityLevel === 'elevated'
    };

    const screening = await Screening.create(screeningData);

    // Parse JSON fields for response
    const processedScreening = {
      ...screening,
      questions: JSON.parse(screening.questions),
      answers: JSON.parse(screening.answers)
    };

    res.status(201).json({
      success: true,
      message: 'Screening completed successfully',
      data: {
        screening: processedScreening,
        result: {
          score: totalScore,
          maxScore,
          severityLevel,
          recommendations,
          followUpNeeded: severityLevel === 'elevated'
        }
      }
    });

  } catch (error) {
    console.error('Error submitting screening:', error);
    res.status(500).json({
      error: 'Failed to submit screening',
      message: 'Unable to process your screening responses'
    });
  }
});

// Get user's screening history
router.get('/history', optionalAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please log in to view your screening history'
      });
    }

    const screenings = await Screening.findAll({ user_id: req.user.id });

    // Parse JSON fields
    const processedScreenings = screenings.map(screening => ({
      ...screening,
      questions: JSON.parse(screening.questions),
      answers: JSON.parse(screening.answers)
    }));

    res.json({
      success: true,
      data: {
        screenings: processedScreenings,
        count: processedScreenings.length
      }
    });

  } catch (error) {
    console.error('Error fetching screening history:', error);
    res.status(500).json({
      error: 'Failed to fetch screening history',
      message: 'Unable to retrieve your screening history'
    });
  }
});

// Get latest screening result
router.get('/latest', optionalAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please log in to view your latest screening'
      });
    }

    const latestScreening = await Screening.db.get(`
      SELECT * FROM screenings 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT 1
    `, [req.user.id]);

    if (!latestScreening) {
      return res.status(404).json({
        error: 'No screenings found',
        message: 'You haven\'t completed any screenings yet'
      });
    }

    const processedScreening = {
      ...latestScreening,
      questions: JSON.parse(latestScreening.questions),
      answers: JSON.parse(latestScreening.answers)
    };

    res.json({
      success: true,
      data: {
        screening: processedScreening
      }
    });

  } catch (error) {
    console.error('Error fetching latest screening:', error);
    res.status(500).json({
      error: 'Failed to fetch latest screening',
      message: 'Unable to retrieve your latest screening'
    });
  }
});

// Get screening statistics
router.get('/stats', async (req, res) => {
  try {
    const totalScreenings = await Screening.count();
    const lowSeverity = await Screening.count({ severity_level: 'low' });
    const moderateSeverity = await Screening.count({ severity_level: 'moderate' });
    const elevatedSeverity = await Screening.count({ severity_level: 'elevated' });
    const followUpNeeded = await Screening.count({ follow_up_needed: 1 });

    // Get average score
    const avgScoreResult = await Screening.db.get(`
      SELECT AVG(total_score) as avgScore, AVG(CAST(json_array_length(answers) AS INTEGER) * 3) as maxPossible
      FROM screenings
    `);

    res.json({
      success: true,
      data: {
        total: totalScreenings,
        severityBreakdown: {
          low: lowSeverity,
          moderate: moderateSeverity,
          elevated: elevatedSeverity
        },
        followUpNeeded,
        averageScore: Math.round(avgScoreResult?.avgScore || 0),
        maxPossibleScore: Math.round(avgScoreResult?.maxPossible || 12)
      }
    });

  } catch (error) {
    console.error('Error fetching screening stats:', error);
    res.status(500).json({
      error: 'Failed to fetch screening statistics',
      message: 'Unable to retrieve screening statistics'
    });
  }
});

module.exports = router;
