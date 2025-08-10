// controllers/binController.js
const admin = require('firebase-admin');
const { body, validationResult, param } = require('express-validator');

// Initialize Firebase Admin SDK (add this to your main app.js or server.js)
// const serviceAccount = require('./path/to/your/serviceAccountKey.json');
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount),
//   databaseURL: "https://your-project-id-default-rtdb.firebaseio.com"
// });

const db = admin.firestore();
const binsCollection = db.collection('bins');

// Validation middleware
const validateBin = [
  body('binId')
    .notEmpty()
    .withMessage('Bin ID is required')
    .isLength({ min: 1, max: 50 })
    .withMessage('Bin ID must be between 1 and 50 characters'),
  
  body('location')
    .notEmpty()
    .withMessage('Location is required')
    .isLength({ min: 1, max: 200 })
    .withMessage('Location must be between 1 and 200 characters'),
  
  body('capacity')
    .isNumeric()
    .withMessage('Capacity must be a number')
    .isFloat({ min: 1, max: 10000 })
    .withMessage('Capacity must be between 1 and 10000 liters'),
  
  body('latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  
  body('longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),

  body('fillLevel')
    .optional()
    .isNumeric()
    .withMessage('Fill level must be a number')
    .isFloat({ min: 0 })
    .withMessage('Fill level must be 0 or greater'),
  
  body('type')
    .optional()
    .isIn(['General', 'Recycling', 'Organic', 'Hazardous'])
    .withMessage('Type must be one of: General, Recycling, Organic, Hazardous')
];

const validateBinId = [
  param('binId')
    .notEmpty()
    .withMessage('Bin ID is required')
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid bin ID format')
];

// Helper function to check if bin exists
const checkBinExists = async (binId) => {
  const snapshot = await binsCollection.where('binId', '==', binId).get();
  return !snapshot.empty;
};

// Helper function to handle validation errors
const handleValidationErrors = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  return null;
};

// CREATE - Register a new bin (NO AUTHENTICATION REQUIRED)
const createBin = async (req, res) => {
  try {
    // Check for validation errors
    const validationError = handleValidationErrors(req, res);
    if (validationError) return validationError;

    const { binId, location, capacity, latitude, longitude, type = 'General' } = req.body;

    // Check if bin with same binId already exists
    const binExists = await checkBinExists(binId);
    if (binExists) {
      return res.status(409).json({
        success: false,
        message: 'Bin ID already exists. Please use a unique ID.'
      });
    }

    // Create new bin document
    const newBin = {
      binId,
      location,
      capacity: parseFloat(capacity),
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      fillLevel: 0,
      fillPercentage: 0,
      type,
      status: 'Active',
      registeredDate: admin.firestore.FieldValue.serverTimestamp(),
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    };

    // Add to Firestore
    const docRef = await binsCollection.add(newBin);

    // Return the created bin with the Firestore document ID
    const createdBin = {
      id: docRef.id,
      ...newBin,
      registeredDate: new Date().toISOString(),
      lastUpdated: new Date().toISOString()
    };

    res.status(201).json({
      success: true,
      message: `Bin ${binId} registered successfully!`,
      data: createdBin
    });

  } catch (error) {
    console.error('Error creating bin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register bin. Please try again.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// READ - Get all bins (NO AUTHENTICATION REQUIRED)
const getAllBins = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, type, location } = req.query;
    
    let query = binsCollection;
    
    // Apply filters
    if (status) {
      query = query.where('status', '==', status);
    }
    if (type) {
      query = query.where('type', '==', type);
    }
    if (location) {
      query = query.where('location', '>=', location)
                  .where('location', '<=', location + '\uf8ff');
    }

    // Apply pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query = query.orderBy('registeredDate', 'desc')
                 .offset(offset)
                 .limit(parseInt(limit));

    const snapshot = await query.get();
    
    const bins = [];
    snapshot.forEach(doc => {
      bins.push({
        id: doc.id,
        ...doc.data(),
        registeredDate: doc.data().registeredDate?.toDate()?.toISOString(),
        lastUpdated: doc.data().lastUpdated?.toDate()?.toISOString()
      });
    });

    // Get total count for pagination (with same filters)
    let countQuery = binsCollection;
    if (status) {
      countQuery = countQuery.where('status', '==', status);
    }
    if (type) {
      countQuery = countQuery.where('type', '==', type);
    }
    
    const totalSnapshot = await countQuery.get();
    const totalCount = totalSnapshot.size;

    res.status(200).json({
      success: true,
      data: bins,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / parseInt(limit)),
        totalCount,
        hasNext: (parseInt(page) * parseInt(limit)) < totalCount,
        hasPrev: parseInt(page) > 1
      }
    });

  } catch (error) {
    console.error('Error fetching bins:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bins',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// READ - Get bin by ID (NO AUTHENTICATION REQUIRED)
const getBinById = async (req, res) => {
  try {
    const validationError = handleValidationErrors(req, res);
    if (validationError) return validationError;

    const { binId } = req.params;

    const snapshot = await binsCollection.where('binId', '==', binId).get();
    
    if (snapshot.empty) {
      return res.status(404).json({
        success: false,
        message: 'Bin not found'
      });
    }

    const doc = snapshot.docs[0];
    const binData = doc.data();

    const bin = {
      id: doc.id,
      ...binData,
      registeredDate: binData.registeredDate?.toDate()?.toISOString(),
      lastUpdated: binData.lastUpdated?.toDate()?.toISOString()
    };

    res.status(200).json({
      success: true,
      data: bin
    });

  } catch (error) {
    console.error('Error fetching bin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bin',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// UPDATE - Update bin information (NO AUTHENTICATION REQUIRED)
const updateBin = async (req, res) => {
  try {
    const validationError = handleValidationErrors(req, res);
    if (validationError) return validationError;

    const { binId } = req.params;
    const updates = req.body;

    // Remove protected fields from updates
    delete updates.binId;
    delete updates.id;
    delete updates.registeredDate;

    const snapshot = await binsCollection.where('binId', '==', binId).get();
    
    if (snapshot.empty) {
      return res.status(404).json({
        success: false,
        message: 'Bin not found'
      });
    }

    const doc = snapshot.docs[0];
    
    // Prepare update data
    const updateData = {
      ...updates,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    };

    // Convert numeric fields
    if (updateData.capacity) {
      updateData.capacity = parseFloat(updateData.capacity);
    }
    if (updateData.latitude) {
      updateData.latitude = parseFloat(updateData.latitude);
    }
    if (updateData.longitude) {
      updateData.longitude = parseFloat(updateData.longitude);
    }

    await doc.ref.update(updateData);

    // Fetch updated document
    const updatedDoc = await doc.ref.get();
    const updatedBin = {
      id: updatedDoc.id,
      ...updatedDoc.data(),
      registeredDate: updatedDoc.data().registeredDate?.toDate()?.toISOString(),
      lastUpdated: updatedDoc.data().lastUpdated?.toDate()?.toISOString()
    };

    res.status(200).json({
      success: true,
      message: 'Bin updated successfully',
      data: updatedBin
    });

  } catch (error) {
    console.error('Error updating bin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update bin',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// GET - Get bin fill level and percentage only (NO AUTHENTICATION REQUIRED)
const getBinFillLevel = async (req, res) => {
  try {
    const validationError = handleValidationErrors(req, res);
    if (validationError) return validationError;

    const { binId } = req.params;

    const snapshot = await binsCollection.where('binId', '==', binId).get();
    
    if (snapshot.empty) {
      return res.status(404).json({
        success: false,
        message: 'Bin not found'
      });
    }

    const doc = snapshot.docs[0];
    const binData = doc.data();
    
    const fillData = {
      binId: binData.binId,
      fillLevel: binData.fillLevel || 0,
      fillPercentage: binData.fillPercentage || 0,
      capacity: binData.capacity,
      status: binData.status,
      lastUpdated: binData.lastUpdated?.toDate()?.toISOString()
    };

    res.status(200).json({
      success: true,
      data: fillData
    });

  } catch (error) {
    console.error('Error fetching bin fill level:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bin fill level',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// GET - Get fill levels for multiple bins (NO AUTHENTICATION REQUIRED)
const getMultipleBinsFillLevels = async (req, res) => {
  try {
    const { binIds } = req.body; // Array of bin IDs
    
    if (!Array.isArray(binIds) || binIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'binIds array is required'
      });
    }

    const fillLevels = [];
    
    // Process bins in batches (Firestore 'in' queries limited to 10 items)
    const batchSize = 10;
    for (let i = 0; i < binIds.length; i += batchSize) {
      const batch = binIds.slice(i, i + batchSize);
      const snapshot = await binsCollection.where('binId', 'in', batch).get();
      
      snapshot.forEach(doc => {
        const data = doc.data();
        fillLevels.push({
          binId: data.binId,
          fillLevel: data.fillLevel || 0,
          fillPercentage: data.fillPercentage || 0,
          capacity: data.capacity,
          status: data.status,
          lastUpdated: data.lastUpdated?.toDate()?.toISOString()
        });
      });
    }

    res.status(200).json({
      success: true,
      data: fillLevels,
      count: fillLevels.length
    });

  } catch (error) {
    console.error('Error fetching multiple bin fill levels:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bin fill levels',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// PATCH - Update bin fill level (Enhanced for ESP32 real-time updates)
  const updateBinFillLevel = async (req, res) => {
    try {
      const validationError = handleValidationErrors(req, res);
      if (validationError) return validationError;

      const { binId } = req.params;
      const { fillLevel, capacity, timestamp } = req.body;

      // Enhanced validation
      if (fillLevel === undefined || fillLevel === null) {
        return res.status(400).json({
          success: false,
          message: 'Fill level is required'
        });
      }

      const numericFillLevel = parseFloat(fillLevel);
      if (isNaN(numericFillLevel) || numericFillLevel < 0) {
        return res.status(400).json({
          success: false,
          message: 'Fill level must be a valid number >= 0'
        });
      }

      // Find the bin
      const snapshot = await binsCollection.where('binId', '==', binId).get();
      
      if (snapshot.empty) {
        return res.status(404).json({
          success: false,
          message: 'Bin not found'
        });
      }

      const doc = snapshot.docs[0];
      const binData = doc.data();
      
      // Use provided capacity or fallback to bin's existing capacity
      const binCapacity = capacity ? parseFloat(capacity) : (binData.capacity || 100);
      
      if (binCapacity <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Bin capacity must be greater than 0'
        });
      }
      
      // Calculate fill percentage with bounds checking
      const rawPercentage = (numericFillLevel / binCapacity) * 100;
      const fillPercentage = Math.min(Math.max(rawPercentage, 0), 100); // Clamp between 0-100
      
      // Determine status based on fill percentage (matching your frontend logic)
      let newStatus = 'Active';
      if (fillPercentage >= 86) {
        newStatus = 'Full';
      } else if (fillPercentage >= 61 && fillPercentage < 86) {
        newStatus = 'Nearly Full';
      } else if (fillPercentage >= 36 && fillPercentage < 61) {
        newStatus = 'Half Full';
      } else if (fillPercentage >= 10 && fillPercentage < 36) {
        newStatus = 'Quarter Full';
      } else if (fillPercentage < 10) {
        newStatus = 'Empty';
      }

      // Prepare update data
      const updateData = {
        fillLevel: numericFillLevel,
        fillPercentage: Math.round(fillPercentage * 100) / 100, // Round to 2 decimal places
        status: newStatus,
        lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        ...(capacity && { capacity: binCapacity }) // Update capacity if provided
      };

      // Add sensor timestamp if provided (useful for ESP32 real-time data)
      if (timestamp) {
        updateData.sensorTimestamp = timestamp;
      }

      // Update the document
      await doc.ref.update(updateData);

      // Log the update for monitoring (useful for debugging ESP32 data)
      console.log(`📊 Bin ${binId} updated:`, {
        fillLevel: numericFillLevel,
        fillPercentage: Math.round(fillPercentage * 100) / 100,
        status: newStatus,
        capacity: binCapacity,
        timestamp: new Date().toISOString()
      });

      // Return success response with all calculated data
      res.status(200).json({
        success: true,
        message: `Bin fill level updated to ${numericFillLevel}L (${fillPercentage.toFixed(1)}%)`,
        data: {
          binId: binData.binId,
          fillLevel: numericFillLevel,
          fillPercentage: Math.round(fillPercentage * 100) / 100,
          status: newStatus,
          capacity: binCapacity,
          lastUpdated: new Date().toISOString(),
          ...(timestamp && { sensorTimestamp: timestamp })
        }
      });

    } catch (error) {
      console.error('❌ Error updating bin fill level:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update bin fill level',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };

  // Additional function for batch updates (useful for multiple ESP32 sensors)
  const updateMultipleBinsFillLevels = async (req, res) => {
    try {
      const { updates } = req.body; // Array of {binId, fillLevel, capacity?, timestamp?}

      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Updates array is required'
        });
      }

      if (updates.length > 50) {
        return res.status(400).json({
          success: false,
          message: 'Maximum 50 updates per batch'
        });
      }

      const results = [];
      const errors = [];
      const batch = db.batch(); // Use Firestore batch for atomic updates

      for (const update of updates) {
        try {
          const { binId, fillLevel, capacity, timestamp } = update;
          
          if (!binId || fillLevel === undefined) {
            errors.push({ binId, error: 'Missing binId or fillLevel' });
            continue;
          }

          const numericFillLevel = parseFloat(fillLevel);
          if (isNaN(numericFillLevel) || numericFillLevel < 0) {
            errors.push({ binId, error: 'Invalid fill level' });
            continue;
          }

          // Find bin document
          const snapshot = await binsCollection.where('binId', '==', binId).get();
          if (snapshot.empty) {
            errors.push({ binId, error: 'Bin not found' });
            continue;
          }

          const doc = snapshot.docs[0];
          const binData = doc.data();
          const binCapacity = capacity ? parseFloat(capacity) : (binData.capacity || 100);
          
          if (binCapacity <= 0) {
            errors.push({ binId, error: 'Invalid capacity' });
            continue;
          }

          // Calculate fill percentage
          const rawPercentage = (numericFillLevel / binCapacity) * 100;
          const fillPercentage = Math.min(Math.max(rawPercentage, 0), 100);
          
          // Determine status
          let newStatus = 'Active';
          if (fillPercentage >= 86) {
            newStatus = 'Full';
          } else if (fillPercentage >= 61 && fillPercentage < 86) {
            newStatus = 'Nearly Full';
          } else if (fillPercentage >= 36 && fillPercentage < 61) {
            newStatus = 'Half Full';
          } else if (fillPercentage >= 10 && fillPercentage < 36) {
            newStatus = 'Quarter Full';
          } else if (fillPercentage < 10) {
            newStatus = 'Empty';
          }

          // Add to batch update
          const updateData = {
            fillLevel: numericFillLevel,
            fillPercentage: Math.round(fillPercentage * 100) / 100,
            status: newStatus,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
            ...(capacity && { capacity: binCapacity }),
            ...(timestamp && { sensorTimestamp: timestamp })
          };

          batch.update(doc.ref, updateData);

          results.push({
            binId: binData.binId,
            fillLevel: numericFillLevel,
            fillPercentage: Math.round(fillPercentage * 100) / 100,
            status: newStatus,
            success: true
          });

        } catch (error) {
          errors.push({ binId: update.binId, error: error.message });
        }
      }

      // Commit batch update
      if (results.length > 0) {
        await batch.commit();
        console.log(`📊 Batch updated ${results.length} bins`);
      }

      res.status(200).json({
        success: true,
        message: `Updated ${results.length} bins successfully`,
        data: results,
        errors: errors.length > 0 ? errors : undefined,
        summary: {
          total: updates.length,
          successful: results.length,
          failed: errors.length
        }
      });

    } catch (error) {
      console.error('❌ Error updating multiple bins fill levels:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };


// DELETE - Remove a bin (NO AUTHENTICATION REQUIRED)
const deleteBin = async (req, res) => {
  try {
    const validationError = handleValidationErrors(req, res);
    if (validationError) return validationError;

    const { binId } = req.params;

    const snapshot = await binsCollection.where('binId', '==', binId).get();
    
    if (snapshot.empty) {
      return res.status(404).json({
        success: false,
        message: 'Bin not found'
      });
    }

    const doc = snapshot.docs[0];
    await doc.ref.delete();

    res.status(200).json({
      success: true,
      message: 'Bin deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting bin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete bin',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// PATCH - Update bin status (NO AUTHENTICATION REQUIRED)
const updateBinStatus = async (req, res) => {
  try {
    const validationError = handleValidationErrors(req, res);
    if (validationError) return validationError;

    const { binId } = req.params;
    const { status } = req.body;

    if (!['Active', 'Inactive', 'Maintenance', 'Full', 'Nearly Full', 'Half Full', 'Quarter Full', 'Empty'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be one of: Active, Inactive, Maintenance, Full, Nearly Full, Half Full, Quarter Full, Empty'
      });
    }

    const snapshot = await binsCollection.where('binId', '==', binId).get();
    
    if (snapshot.empty) {
      return res.status(404).json({
        success: false,
        message: 'Bin not found'
      });
    }

    const doc = snapshot.docs[0];
    await doc.ref.update({
      status,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(200).json({
      success: true,
      message: `Bin status updated to ${status}`
    });

  } catch (error) {
    console.error('Error updating bin status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update bin status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// GET - Get bins statistics (NO AUTHENTICATION REQUIRED)
const getBinStats = async (req, res) => {
  try {
    const totalSnapshot = await binsCollection.get();
    const activeSnapshot = await binsCollection.where('status', '==', 'Active').get();
    const inactiveSnapshot = await binsCollection.where('status', '==', 'Inactive').get();
    const maintenanceSnapshot = await binsCollection.where('status', '==', 'Maintenance').get();

    const stats = {
      total: totalSnapshot.size,
      active: activeSnapshot.size,
      inactive: inactiveSnapshot.size,
      maintenance: maintenanceSnapshot.size,
      byType: {}
    };

    // Get stats by type
    const types = ['General', 'Recycling', 'Organic', 'Hazardous'];
    for (const type of types) {
      const typeSnapshot = await binsCollection.where('type', '==', type).get();
      stats.byType[type] = typeSnapshot.size;
    }

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Error fetching bin stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bin statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Export all functions without authentication middleware
module.exports = {
  createBin: [validateBin, createBin],
  getAllBins: [getAllBins],
  getBinById: [validateBinId, getBinById],
  updateBin: [validateBinId, validateBin, updateBin],
  deleteBin: [validateBinId, deleteBin],
  getBinFillLevel: [validateBinId, getBinFillLevel],
  getMultipleBinsFillLevels: [getMultipleBinsFillLevels],
  updateBinStatus: [
    validateBinId,
    body('status').notEmpty().withMessage('Status is required'),
    updateBinStatus
  ],
 updateBinFillLevel: [ 
    validateBinId,
    body('fillLevel').isNumeric().withMessage('Fill level must be a number'),
    body('capacity').optional().isNumeric().withMessage('Capacity must be a number'),
    body('timestamp').optional().isISO8601().withMessage('Timestamp must be valid ISO 8601 format'),
    updateBinFillLevel
  ],
  updateMultipleBinsFillLevels: [
    body('updates').isArray().withMessage('Updates must be an array'),
    updateMultipleBinsFillLevels
  ],
  getBinStats: [getBinStats]
};