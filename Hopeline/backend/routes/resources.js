const express = require('express');
const { query } = require('express-validator');
const { Resource } = require('../models');

const router = express.Router();

// Get all resources with optional filtering
router.get('/', [
  query('category').optional().isString().withMessage('Category must be a string'),
  query('search').optional().isString().withMessage('Search must be a string'),
  query('featured').optional().isBoolean().withMessage('Featured must be a boolean')
], async (req, res) => {
  try {
    const { category, search, featured } = req.query;
    let resources;

    if (category && category !== 'All') {
      resources = await Resource.findByCategory(category);
    } else if (featured === 'true') {
      resources = await Resource.getFeatured();
    } else {
      resources = await Resource.findAll({ is_active: 1 });
    }

    // Apply search filter if provided
    if (search) {
      const searchTerm = search.toLowerCase();
      resources = resources.filter(resource => 
        resource.title.toLowerCase().includes(searchTerm) ||
        resource.description.toLowerCase().includes(searchTerm) ||
        (resource.tags && JSON.parse(resource.tags).some(tag => 
          tag.toLowerCase().includes(searchTerm)
        ))
      );
    }

    // Parse JSON fields for client
    const processedResources = resources.map(resource => ({
      ...resource,
      tags: resource.tags ? JSON.parse(resource.tags) : []
    }));

    res.json({
      success: true,
      data: {
        resources: processedResources,
        count: processedResources.length
      }
    });

  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({
      error: 'Failed to fetch resources',
      message: 'Unable to retrieve resources'
    });
  }
});

// Get unique categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await Resource.db.all(`
      SELECT DISTINCT category 
      FROM resources 
      WHERE is_active = 1 
      ORDER BY category
    `);

    res.json({
      success: true,
      data: {
        categories: categories.map(c => c.category)
      }
    });

  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      error: 'Failed to fetch categories',
      message: 'Unable to retrieve resource categories'
    });
  }
});

// Get a specific resource by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const resource = await Resource.findById(id);

    if (!resource || !resource.is_active) {
      return res.status(404).json({
        error: 'Resource not found',
        message: 'The requested resource does not exist'
      });
    }

    const processedResource = {
      ...resource,
      tags: resource.tags ? JSON.parse(resource.tags) : []
    };

    res.json({
      success: true,
      data: {
        resource: processedResource
      }
    });

  } catch (error) {
    console.error('Error fetching resource:', error);
    res.status(500).json({
      error: 'Failed to fetch resource',
      message: 'Unable to retrieve the requested resource'
    });
  }
});

module.exports = router;
