-- Rename Steganography & Digital Watermarking to Steganography only and remove Digital Watermarking from details
UPDATE "Skill"
SET
  "name" = 'Steganography',
  "description" = 'Research on covert information hiding and coverless steganography across digital media.',
  "details" = 'Coverless Steganography
Image Steganography
Audio Steganography
Video Steganography
Information Hiding & Detection',
  "icon" = 'eye',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "name" = 'Steganography & Digital Watermarking'
   OR "name" LIKE '%Watermarking%';
