const fs = require('fs');
const path = require('path');

/**
 * Safely deletes a locally uploaded file under `/uploads/` if it exists.
 * Ignores external URLs or missing files.
 * @param {string} [fileUrl] - Stored path (e.g., `/uploads/image-123.png`)
 */
const removeLocalUpload = (fileUrl) => {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) {
    return;
  }
  const filename = path.basename(fileUrl);
  const fullPath = path.join(process.cwd(), 'uploads', filename);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
};

module.exports = { removeLocalUpload };
