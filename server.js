require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const chatRouter = require('./routes/chat');
const apiService = require('./services/apiService');

const app = express();
const PORT = process.env.PORT || 8503;

// Configure CORS and parser middlewares
app.use(cors());
app.use(express.json());

// Chatbot SSE Endpoint
app.use('/api/chat', chatRouter);

// Profile Endpoint
app.get('/api/profile', async (req, res) => {
  const forceCached = req.query.force_cached === 'true';
  try {
    const profile = await apiService.getUserProfile(forceCached);
    res.json(profile);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Tenants list dropdown options
app.get('/api/tenants', async (req, res) => {
  const forceCached = req.query.force_cached === 'true';
  try {
    const options = await apiService.getTenantOptions(forceCached);
    res.json(options);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Serve frontend static assets in production
app.use(express.static(path.join(__dirname, 'frontend', 'dist')));

app.get('*', (req, res) => {
  // If the request doesn't match backend api routes, fall back to React's index.html
  res.sendFile(path.join(__dirname, 'frontend', 'dist', 'index.html'), (err) => {
    if (err) {
      res.status(404).send('Web app frontend resources not built yet.');
    }
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Grow-Matic Admin Intelligence Web App running on http://0.0.0.0:${PORT}`);
});
