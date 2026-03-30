require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const rateLimit = require('express-rate-limit');

const app = express();
app.use(cors());
app.use(express.json({limit: '10mb'}));

// Rate limiting - max 10 requests per minute per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: {error: 'Too many requests, slow down!'},
});
app.use(limiter);

// Health check
app.get('/', (req, res) => res.json({status: 'ClipartAI Backend Running!'}));

// Generate clipart
app.post('/generate', async (req, res) => {
  const {prompt, image, strength} = req.body;

  // Input validation
  if (!prompt || !image) {
    return res.status(400).json({error: 'prompt and image are required'});
  }
  if (typeof prompt !== 'string' || prompt.length > 200) {
    return res.status(400).json({error: 'Invalid prompt'});
  }
  if (!image.startsWith('data:image/')) {
    return res.status(400).json({error: 'Invalid image format'});
  }

  try {
    // Start prediction
    const response = await axios.post(
      'https://api.replicate.com/v1/predictions',
      {
        version: '15a3689ee13b0d2616e98820eca31d4af4b36f754a1a07c39bd0ebdcd9f3fc9c',
        input: {
          prompt: prompt + ', high quality, detailed clipart',
          image,
          strength: strength || 0.8,
        },
      },
      {
        headers: {
          Authorization: `Token ${process.env.REPLICATE_API_KEY}`,
          'Content-Type': 'application/json',
        },
      },
    );

    let result = response.data;

    // Poll until done
    while (result.status !== 'succeeded' && result.status !== 'failed') {
      await new Promise(r => setTimeout(r, 2000));
      const poll = await axios.get(
        `https://api.replicate.com/v1/predictions/${result.id}`,
        {headers: {Authorization: `Token ${process.env.REPLICATE_API_KEY}`}},
      );
      result = poll.data;
    }

    if (result.status === 'succeeded') {
      return res.json({url: result.output[0]});
    } else {
      return res.status(500).json({error: 'Generation failed'});
    }
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({error: 'Server error'});
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));