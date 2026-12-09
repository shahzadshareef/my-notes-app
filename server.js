const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_notes_key_12345';

app.use(cors());
app.use(express.json());

// --- MongoDB Connection ---
const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.log('❌ MONGO_URI missing in .env file!');
}

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas successfully!'))
  .catch((err) => console.log('❌ MongoDB connection error:', err.message));

// --- Mongoose Models (NeDB ki jagah) ---
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const noteSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  title: { type: String, required: true },
  content: { type: String, required: true },
  color: { type: String, default: 'default' },
  createdAt: { type: Date, default: Date.now }
});
const Note = mongoose.model('Note', noteSchema);

// Authentication Middleware - same as before
const auth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No authentication token provided, authorization denied' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token is invalid or expired', error: error.message });
  }
};

// 1. Health check
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the Secure Notes API!',
    status: 'Server is running smoothly',
    database: 'MongoDB Atlas',
    security: 'JWT Token authentication active'
  });
});

// 2. Signup
app.post('/api/auth/signup', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Please enter all fields (username and password)' });
  }
  if (username.trim().length < 3) {
    return res.status(400).json({ message: 'Username must be at least 3 characters long' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long' });
  }
  try {
    const normalizedUsername = username.trim().toLowerCase();
    const existingUser = await User.findOne({ username: normalizedUsername });
    if (existingUser) {
      return res.status(400).json({ message: 'Username is already taken' });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const newUser = await User.create({
      username: normalizedUsername,
      password: hashedPassword
    });
    const token = jwt.sign({ userId: newUser._id.toString() }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({
      token,
      user: { id: newUser._id, username: newUser.username }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error registering user', error: error.message });
  }
});

// 3. Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Please enter all fields (username and password)' });
  }
  try {
    const normalizedUsername = username.trim().toLowerCase();
    const user = await User.findOne({ username: normalizedUsername });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ userId: user._id.toString() }, JWT_SECRET, { expiresIn: '7d' });
    res.status(200).json({
      token,
      user: { id: user._id, username: user.username }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error logging in', error: error.message });
  }
});

// 4. GET all notes
app.get('/api/notes', auth, async (req, res) => {
  try {
    const notes = await Note.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.status(200).json(notes);
  } catch (error) {
    res.status(500).json({ message: 'Server error retrieving notes', error: error.message });
  }
});

// 5. POST a new note
app.post('/api/notes', auth, async (req, res) => {
  const { title, content, color } = req.body;
  if (!title || !content) {
    return res.status(400).json({ message: 'Please provide both title and content for the note' });
  }
  try {
    const newNote = await Note.create({
      userId: req.userId,
      title: title.trim(),
      content: content.trim(),
      color: color || 'default'
    });
    res.status(201).json(newNote);
  } catch (error) {
    res.status(500).json({ message: 'Server error creating note', error: error.message });
  }
});

// 6. PUT (Update) a note
app.put('/api/notes/:id', auth, async (req, res) => {
  const { id } = req.params;
  const { title, content, color } = req.body;
  if (!title || !content) {
    return res.status(400).json({ message: 'Please provide both title and content for the note' });
  }
  try {
    const note = await Note.findOne({ _id: id });
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }
    if (note.userId !== req.userId) {
      return res.status(403).json({ message: 'Not authorized to edit this note' });
    }
    note.title = title.trim();
    note.content = content.trim();
    note.color = color || 'default';
    await note.save();
    res.status(200).json(note);
  } catch (error) {
    res.status(500).json({ message: 'Server error updating note', error: error.message });
  }
});

// 7. DELETE a note
app.delete('/api/notes/:id', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const note = await Note.findOne({ _id: id });
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }
    if (note.userId !== req.userId) {
      return res.status(403).json({ message: 'Not authorized to delete this note' });
    }
    await Note.deleteOne({ _id: id });
    res.status(200).json({ message: 'Note deleted successfully', _id: id });
  } catch (error) {
    res.status(500).json({ message: 'Server error deleting note', error: error.message });
  }
});

app.use((req, res, next) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: 'An unexpected error occurred on the server',
    error: err.message
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📡 Base API URL: http://localhost:${PORT}`);
});