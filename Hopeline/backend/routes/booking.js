const express = require('express');
const { body, validationResult } = require('express-validator');
const { Booking } = require('../models');
const { optionalAuth } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// Get user's bookings
router.get('/my-bookings', optionalAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please log in to view your bookings'
      });
    }

    const bookings = await Booking.findAll({ user_id: req.user.id });

    res.json({
      success: true,
      data: {
        bookings,
        count: bookings.length
      }
    });

  } catch (error) {
    console.error('Error fetching user bookings:', error);
    res.status(500).json({
      error: 'Failed to fetch bookings',
      message: 'Unable to retrieve your bookings'
    });
  }
});

// Create new booking
router.post('/', optionalAuth, [
  body('focusArea')
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Focus area is required and must be under 100 characters'),
  body('preferredDate')
    .isISO8601()
    .withMessage('Preferred date must be a valid date'),
  body('preferredTime')
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Preferred time must be in HH:MM format'),
  body('contactMethod')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Contact method is required'),
  body('alias')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Alias must be under 50 characters'),
  body('notes')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Notes must be under 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { focusArea, preferredDate, preferredTime, contactMethod, alias, notes } = req.body;
    const userId = req.user ? req.user.id : null;
    const sessionId = req.user ? null : uuidv4();

    // Validate date is not in the past
    const bookingDate = new Date(preferredDate + 'T' + preferredTime);
    const now = new Date();
    
    if (bookingDate <= now) {
      return res.status(400).json({
        error: 'Invalid date',
        message: 'Booking date and time must be in the future'
      });
    }

    const bookingData = {
      user_id: userId,
      session_id: sessionId,
      alias: alias || (req.user ? req.user.display_name : null),
      focus_area: focusArea,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      contact_method: contactMethod,
      notes: notes || null,
      status: 'pending'
    };

    const booking = await Booking.create(bookingData);

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: {
        booking
      }
    });

  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({
      error: 'Failed to create booking',
      message: 'Unable to create your booking'
    });
  }
});

// Update booking status (admin only in a real app, but simplified here)
router.put('/:id/status', optionalAuth, [
  body('status')
    .isIn(['pending', 'confirmed', 'completed', 'cancelled'])
    .withMessage('Status must be one of: pending, confirmed, completed, cancelled')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { status } = req.body;

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({
        error: 'Booking not found',
        message: 'The booking you\'re trying to update doesn\'t exist'
      });
    }

    // Only allow users to cancel their own bookings
    if (req.user && booking.user_id === req.user.id) {
      if (status !== 'cancelled') {
        return res.status(403).json({
          error: 'Access denied',
          message: 'You can only cancel your own bookings'
        });
      }
    }

    const updatedBooking = await Booking.update(id, { status });

    res.json({
      success: true,
      message: 'Booking status updated successfully',
      data: {
        booking: updatedBooking
      }
    });

  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({
      error: 'Failed to update booking',
      message: 'Unable to update booking status'
    });
  }
});

// Cancel a booking
router.delete('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findById(id);

    if (!booking) {
      return res.status(404).json({
        error: 'Booking not found',
        message: 'The booking you\'re trying to cancel doesn\'t exist'
      });
    }

    // Check ownership - only allow cancellation of own bookings
    const canCancel = req.user && booking.user_id === req.user.id;
    
    if (!canCancel) {
      return res.status(403).json({
        error: 'Access denied',
        message: 'You can only cancel your own bookings'
      });
    }

    // Instead of deleting, mark as cancelled
    await Booking.update(id, { status: 'cancelled' });

    res.json({
      success: true,
      message: 'Booking cancelled successfully'
    });

  } catch (error) {
    console.error('Error cancelling booking:', error);
    res.status(500).json({
      error: 'Failed to cancel booking',
      message: 'Unable to cancel the booking'
    });
  }
});

// Get booking statistics
router.get('/stats', async (req, res) => {
  try {
    const totalBookings = await Booking.count();
    const pendingBookings = await Booking.count({ status: 'pending' });
    const confirmedBookings = await Booking.count({ status: 'confirmed' });
    const completedBookings = await Booking.count({ status: 'completed' });

    res.json({
      success: true,
      data: {
        total: totalBookings,
        pending: pendingBookings,
        confirmed: confirmedBookings,
        completed: completedBookings,
        cancelled: totalBookings - (pendingBookings + confirmedBookings + completedBookings)
      }
    });

  } catch (error) {
    console.error('Error fetching booking stats:', error);
    res.status(500).json({
      error: 'Failed to fetch booking statistics',
      message: 'Unable to retrieve booking statistics'
    });
  }
});

module.exports = router;
