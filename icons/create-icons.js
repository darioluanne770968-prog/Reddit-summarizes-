const fs = require('fs');

// Simple PNG creator for solid color icons
// This creates basic colored PNG icons for the extension

function createPNG(size) {
  // PNG file structure
  const width = size;
  const height = size;

  // PNG signature
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // Helper function to create CRC32
  function crc32(data) {
    let crc = 0xFFFFFFFF;
    const table = [];
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c;
    }
    for (let i = 0; i < data.length; i++) {
      crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  // Helper function to create chunk
  function createChunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);

    const typeBuffer = Buffer.from(type);
    const crcData = Buffer.concat([typeBuffer, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(crcData));

    return Buffer.concat([length, typeBuffer, data, crc]);
  }

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type (RGB)
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Create image data (gradient from purple to blue)
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0); // filter byte
    for (let x = 0; x < width; x++) {
      // Calculate distance from center for circular gradient
      const cx = width / 2;
      const cy = height / 2;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const maxDist = Math.sqrt(cx * cx + cy * cy);
      const ratio = Math.min(dist / (maxDist * 0.9), 1);

      // Gradient colors
      const r1 = 0x66, g1 = 0x7e, b1 = 0xea; // #667eea
      const r2 = 0x76, g2 = 0x4b, b2 = 0xa2; // #764ba2

      // Inside circle
      if (dist < cx * 0.85) {
        // Mix colors based on position
        const t = (x + y) / (width + height);
        const r = Math.round(r1 + (r2 - r1) * t);
        const g = Math.round(g1 + (g2 - g1) * t);
        const b = Math.round(b1 + (b2 - b1) * t);
        rawData.push(r, g, b);
      } else {
        // Transparent (white for RGB)
        rawData.push(255, 255, 255);
      }
    }
  }

  // Compress using deflate (simple implementation)
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(Buffer.from(rawData));

  // Create chunks
  const ihdrChunk = createChunk('IHDR', ihdr);
  const idatChunk = createChunk('IDAT', compressed);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Generate icons
const sizes = [16, 48, 128];
sizes.forEach(size => {
  const png = createPNG(size);
  fs.writeFileSync(`${__dirname}/icon${size}.png`, png);
  console.log(`Created icon${size}.png`);
});

console.log('All icons created!');
