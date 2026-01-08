// server.js
// npm install express nsfwjs @tensorflow/tfjs-node axios

const express = require('express');
const nsfwjs = require('nsfwjs');
const tf = require('@tensorflow/tfjs-node');
const axios = require('axios');

const app = express();

let model = null;

// Load model
async function loadModel() {
  try {
    console.log('📊 Loading NSFWJS model...');
    model = await nsfwjs.load();
    console.log('✅ Model loaded!');
  } catch (err) {
    console.error('❌ Error loading model:', err);
  }
}

// Scan image function
async function scanImageFromUrl(url) {
  try {
    if (!model) {
      console.error('❌ Model not loaded yet');
      return null;
    }

    console.log(`\n🔍 Scanning: ${url}`);

    // Fetch image
    const response = await axios.get(url, { responseType: 'arraybuffer' });
    const buffer = Buffer.from(response.data, 'binary');

    // Decode image
    const img = tf.node.decodeImage(buffer, 3);

    // Classify
    const predictions = await model.classify(img);
    img.dispose();

    // Check if NSFW
    const nsfw = predictions.find(p => 
      p.className === 'Hentai' || 
      p.className === 'Porn' || 
      p.className === 'Sexy'
    );
    const isNSFW = nsfw && nsfw.probability > 0.5;

    const result = {
      isNSFW,
      confidence: nsfw?.probability || 0,
      predictions: predictions.map(p => ({
        class: p.className,
        probability: parseFloat(p.probability.toFixed(4))
      }))
    };

    // Log results
    console.log('📊 Results:');
    console.log(`   NSFW: ${isNSFW ? '🚫 YES' : '✅ NO'}`);
    console.log(`   Confidence: ${(result.confidence * 100).toFixed(2)}%`);
    console.log('   Predictions:');
    predictions.forEach(p => {
      console.log(`   - ${p.className}: ${(p.probability * 100).toFixed(2)}%`);
    });

    return result;

  } catch (err) {
    console.error('❌ Scan error:', err.message);
    return null;
  }
}

loadModel();

app.use(express.json());

// Health check
app.get('/', (req, res) => {
  res.json({ 
    status: '✅ Running',
    endpoint: 'POST /classify',
    usage: 'Send {"url": "image_url_here"}'
  });
});

// Classify endpoint
app.post('/classify', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.json({ error: 'No URL provided' });

  const result = await scanImageFromUrl(url);
  
  if (result) {
    res.json(result);
  } else {
    res.json({ error: 'Failed to scan image' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`📝 POST /classify with {"url": "image_url"}\n`);
});
