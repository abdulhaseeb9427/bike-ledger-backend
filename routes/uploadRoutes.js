import express from 'express';
import { upload, uploadToCloudinary, deleteFromCloudinary } from '../middleware/upload.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Upload single image
router.post('/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ 
        success: false, 
        message: 'No file uploaded' 
      });
    }

    let imageData;

    if (process.env.UPLOAD_TYPE === 'cloudinary' && process.env.CLOUDINARY_CLOUD_NAME) {
      // Upload to Cloudinary
      const result = await uploadToCloudinary(req.file.path);
      imageData = {
        url: result.url,
        publicId: result.publicId,
        filename: req.file.filename
      };

      // Delete local file after cloud upload
      fs.unlinkSync(req.file.path);
    } else {
      // Use local storage
      imageData = {
        url: `/uploads/${req.file.filename}`,
        publicId: null,
        filename: req.file.filename
      };
    }

    res.json({ success: true, image: imageData });
  } catch (error) {
    if (req.file && req.file.path) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// Upload multiple images
router.post('/images', upload.array('images', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'No files uploaded' 
      });
    }

    const images = [];

    for (const file of req.files) {
      let imageData;

      if (process.env.UPLOAD_TYPE === 'cloudinary' && process.env.CLOUDINARY_CLOUD_NAME) {
        const result = await uploadToCloudinary(file.path);
        imageData = {
          url: result.url,
          publicId: result.publicId,
          filename: file.filename
        };
        fs.unlinkSync(file.path);
      } else {
        imageData = {
          url: `/uploads/${file.filename}`,
          publicId: null,
          filename: file.filename
        };
      }

      images.push(imageData);
    }

    res.json({ success: true, images });
  } catch (error) {
    // Clean up uploaded files on error
    if (req.files) {
      req.files.forEach(file => {
        if (file.path && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete image
router.delete('/image', async (req, res) => {
  try {
    const { publicId, filename } = req.body;

    if (publicId && process.env.CLOUDINARY_CLOUD_NAME) {
      await deleteFromCloudinary(publicId);
    } else if (filename) {
      const filePath = path.join(__dirname, '../uploads', filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.json({ success: true, message: 'Image deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

