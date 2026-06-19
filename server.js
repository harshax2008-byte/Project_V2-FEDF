const express = require('express');
const cors = require('cors');
const { initDb } = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Database
initDb();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tickets', require('./routes/tickets'));

// Simple default route for API status
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Hospital IT Support API is running.' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ msg: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
