// Example Express app for testing auto-api-client
const express = require('express');
const app = express();

app.use(express.json());

// GET routes
app.get('/users', (req, res) => {
  res.json([
    { id: 1, name: 'John Doe', email: 'john@example.com' },
    { id: 2, name: 'Jane Smith', email: 'jane@example.com' },
  ]);
});

app.get('/users/:id', (req, res) => {
  res.json({
    id: parseInt(req.params.id),
    name: 'John Doe',
    email: 'john@example.com',
  });
});

app.get('/users/:id/posts', (req, res) => {
  res.json([
    { id: 1, title: 'Post 1', userId: parseInt(req.params.id) },
    { id: 2, title: 'Post 2', userId: parseInt(req.params.id) },
  ]);
});

// POST routes
app.post('/users', (req, res) => {
  res.json({
    id: Math.floor(Math.random() * 1000),
    ...req.body,
  });
});

app.post('/users/:id/posts', (req, res) => {
  res.json({
    id: Math.floor(Math.random() * 1000),
    userId: parseInt(req.params.id),
    ...req.body,
  });
});

// PUT routes
app.put('/users/:id', (req, res) => {
  res.json({
    id: parseInt(req.params.id),
    ...req.body,
  });
});

// DELETE routes
app.delete('/users/:id', (req, res) => {
  res.status(204).send();
});

// Query parameters example
app.get('/search', (req, res) => {
  const { q, limit, offset } = req.query;
  res.json({
    query: q,
    limit: limit ? parseInt(limit) : 10,
    offset: offset ? parseInt(offset) : 0,
    results: [],
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;
