import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  Search, 
  FileText, 
  AlertCircle, 
  Loader2, 
  RefreshCw,
  NotebookPen,
  Pencil,
  Lock,
  User,
  LogOut,
  UserPlus,
  LogIn,
  Sun,
  Moon,
  Mic,
  MicOff
} from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : 'http://localhost:5000/api';

function App() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Theme State
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  // Authentication States
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [username, setUsername] = useState(localStorage.getItem('username') || '');
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'signup'
  
  // Auth Form State
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authError, setAuthError] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  

  // Notes Form & Editing State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  //Voice input state
  const[isRecording,setlsRecording]=useState(false);
  const[recognition,setRecognition]=useState(null);

  // Mic on/off karne ka function - Step 4
const toggleRecording = () => {
  if (!recognition) {
    alert('Chrome ya Edge browser use karo bhai. Mic support nahi hai.');
    return;
  }
  
  if (isRecording) {
    recognition.stop();
    setIsRecording(false);
  } else {
    recognition.start();
    setIsRecording(true);
  }
};
  // Apply Theme class to document root
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);
// Speech Recognition Setup - Mic ke liye
useEffect(() => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US'; // Urdu ke liye. English chahiye to 'en-US' kar do

    rec.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setContent((prev) => prev + transcript); // <- yahan quote hata di
    };

    rec.onerror = () => setIsRecording(false);
    rec.onend = () => setIsRecording(false);
    setRecognition(rec);
  }
}, []);
  // Fetch all notes from API (authenticated)
  const fetchNotes = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/notes`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      // Auto logout if token is expired/invalid
      if (response.status === 401) {
        handleLogout();
        throw new Error('Session expired. Please log in again.');
      }

      if (!response.ok) {
        throw new Error('Failed to fetch notes from the server');
      }
      const data = await response.json();
      setNotes(data);
    } catch (err) {
      console.error('Error fetching notes:', err);
      setError(err.message || 'Could not connect to the backend server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchNotes();
    }
  }, [token]);

  // Handle Authentication (Login/Signup)
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);

    // Frontend validations
    if (!authUsername.trim() || !authPassword) {
      setAuthError('Please fill in all fields');
      return;
    }
    if (authMode === 'signup' && authPassword !== authConfirmPassword) {
      setAuthError('Passwords do not match');
      return;
    }

    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? 'login' : 'signup';
      const response = await fetch(`${API_BASE_URL}/auth/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      // Save token & user to localStorage and State
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.user.username);
      setToken(data.token);
      setUsername(data.user.username);
      
      // Clear auth forms
      setAuthUsername('');
      setAuthPassword('');
      setAuthConfirmPassword('');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setToken(null);
    setUsername('');
    setNotes([]);
    setEditingNoteId(null);
    setTitle('');
    setContent('');
  };

  // Add or update a note (authenticated)
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !token) return;

    setIsSubmitting(true);
    try {
      const url = editingNoteId ? `${API_BASE_URL}/notes/${editingNoteId}` : `${API_BASE_URL}/notes`;
      const method = editingNoteId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
        }),
      });

      if (response.status === 401) {
        handleLogout();
        throw new Error('Session expired. Please log in again.');
      }

      if (!response.ok) {
        throw new Error(`Failed to ${editingNoteId ? 'update' : 'save'} the note`);
      }

      const savedNote = await response.json();

      if (editingNoteId) {
        // Update note in UI state
        setNotes((prevNotes) =>
          prevNotes.map((note) => (note._id === editingNoteId ? savedNote : note))
        );
        setEditingNoteId(null);
      } else {
        // Add new note to the top
        setNotes((prevNotes) => [savedNote, ...prevNotes]);
      }
      
      // Clear Form
      setTitle('');
      setContent('');
    } catch (err) {
      alert('Error saving note: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Populate form to edit a note
  const startEditing = (note) => {
    setEditingNoteId(note._id);
    setTitle(note.title);
    setContent(note.content);
    // Smooth scroll to form at the top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Cancel edit mode
  const cancelEditing = () => {
    setEditingNoteId(null);
    setTitle('');
    setContent('');
  };

  // Delete a note (authenticated)
  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this note?')) return;

    try {
      const response = await fetch(`${API_BASE_URL}/notes/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        handleLogout();
        throw new Error('Session expired. Please log in again.');
      }

      if (!response.ok) {
        throw new Error('Failed to delete the note');
      }

      // If we are currently editing the note that gets deleted, clear edit mode
      if (editingNoteId === id) {
        cancelEditing();
      }

      // Remove from UI state
      setNotes((prevNotes) => prevNotes.filter((note) => note._id !== id));
    } catch (err) {
      alert('Error deleting note: ' + err.message);
    }
  };

  // Filter notes based on search term
  const filteredNotes = notes.filter(
    (note) =>
      note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      note.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Format timestamp nicely
  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  // 1. RENDER AUTHENTICATION PAGE (Login/Signup Screen)
  if (!token) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col justify-center items-center p-4 font-sans relative overflow-hidden transition-colors duration-300">
        {/* Theme Toggle in top corner */}
        <div className="absolute top-4 right-4 z-20">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-650 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl transition-all cursor-pointer shadow-sm"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
          </button>
        </div>

        {/* Animated blurred backgrounds */}
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-indigo-650/10 dark:bg-indigo-650/15 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-purple-650/5 dark:bg-purple-650/10 rounded-full blur-3xl" />

        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-2xl relative z-10 transition-colors duration-300">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-indigo-500 to-purple-500" />
          
          <div className="flex flex-col items-center gap-3 mb-8 text-center">
            <div className="bg-indigo-600 p-3 rounded-2xl shadow-lg shadow-indigo-600/20">
              <NotebookPen className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">MERN Notes</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Please sign in or create an account to manage your notes privately.</p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-200 text-xs rounded-lg flex items-center gap-2 mb-5 animate-in fade-in duration-300">
              <AlertCircle className="h-4 w-4 text-red-500 dark:text-red-400 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" /> Username
              </label>
              <input
                type="text"
                placeholder="Enter username..."
                required
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder:text-slate-400 dark:placeholder:text-slate-655"
                value={authUsername}
                onChange={(e) => setAuthUsername(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" /> Password
              </label>
              <input
                type="password"
                placeholder="Enter password (min. 6 chars)..."
                required
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder:text-slate-400 dark:placeholder:text-slate-655"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
              />
            </div>

            {authMode === 'signup' && (
              <div className="flex flex-col gap-1.5 animate-in slide-in-from-top-2 duration-300">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> Confirm Password
                </label>
                <input
                  type="password"
                  placeholder="Confirm password..."
                  required
                  className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder:text-slate-400 dark:placeholder:text-slate-655"
                  value={authConfirmPassword}
                  onChange={(e) => setAuthConfirmPassword(e.target.value)}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="mt-3 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800/40 text-sm font-bold text-white rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {authLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Authenticating...
                </>
              ) : authMode === 'login' ? (
                <>
                  <LogIn className="h-4 w-4" /> Sign In
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" /> Create Account
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 text-center text-sm">
            <span className="text-slate-500 dark:text-slate-400">
              {authMode === 'login' ? "Don't have an account?" : "Already have an account?"}{' '}
            </span>
            <button
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'signup' : 'login');
                setAuthError(null);
              }}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-550 dark:hover:text-indigo-300 underline cursor-pointer bg-transparent border-none p-0"
            >
              {authMode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. RENDER MAIN SECURED APPLICATION
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col font-sans transition-colors duration-300">
      
      {/* Header / Navbar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 backdrop-blur sticky top-0 z-10 px-4 py-4 sm:px-6 lg:px-8 transition-colors duration-300">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2.5 rounded-xl shadow-lg shadow-indigo-500/20">
              <NotebookPen className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl m-0">MERN Notes</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">Simple &amp; secure note keeping</p>
            </div>
          </div>

          <div className="flex items-center w-full md:w-auto gap-3 justify-between md:justify-end">
            
            {/* Search bar */}
            <div className="relative w-full sm:w-60">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Search className="h-4 w-4 text-slate-400 dark:text-slate-500" />
              </span>
              <input
                type="text"
                placeholder="Search notes..."
                className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-255 dark:border-slate-750 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Header controls (Theme, Profile, Logout) */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Theme Toggle Button */}
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2.5 bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-all cursor-pointer"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Profile Badge */}
              <div className="hidden sm:flex flex-col items-end px-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">@{username}</span>
                <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wider">Owner</span>
              </div>
              
              <div className="bg-slate-100 dark:bg-slate-850 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center">
                <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-2.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs font-bold text-red-700 dark:text-red-200 rounded-lg transition-all cursor-pointer"
                title="Logout"
              >
                <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Logout</span>
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 sm:px-6 lg:px-8 flex flex-col gap-8">
        
        {/* Connection Error Banner */}
        {error && (
          <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-800 dark:text-red-200 text-sm">Server Connection Issue</h3>
                <p className="text-xs text-red-655 dark:text-red-300/80 mt-1">{error}</p>
              </div>
            </div>
            <button
              onClick={fetchNotes}
              className="flex items-center gap-2 px-3 py-1.5 bg-red-150/40 hover:bg-red-150/60 dark:bg-red-900/40 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-755 text-xs font-semibold text-red-800 dark:text-red-200 rounded-lg transition-all"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}

        {/* Note Creator/Editor Form */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden transition-colors duration-300">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
            {editingNoteId ? '✏️ Edit Note' : '📝 Create a New Private Note'}
          </h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            
            <div className="flex flex-col gap-1.5">
              <label htmlFor="title" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Title
              </label>
              <input
                id="title"
                type="text"
                placeholder="Enter note title..."
                required
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder:text-slate-400 dark:placeholder:text-slate-655"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            
            <div className="flex flex-col gap-1.5">
              <label htmlFor="content" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Content
              </label>
              <textarea
                id="content"
                placeholder="Write your note description here..."
                required
                rows={3}
                className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder:text-slate-400 dark:placeholder:text-slate-655 resize-none transition-colors"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mt-2">
  {/* Add/Update Button */}
  <button
    type="submit"
    disabled={isSubmitting || !title.trim() || !content.trim()}
    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-850/40 disabled:text-slate-455 dark:disabled:bg-indigo-800/40 dark:disabled:text-slate-500 text-sm font-bold text-white rounded-lg transition-all shadow-md shadow-indigo-600/10 cursor-pointer disabled:cursor-not-allowed"
  >
    {isSubmitting ? (
      <>
        <Loader2 className="h-4 w-4 animate-spin" /> Saving...
      </>
    ) : editingNoteId ? (
      <>
        <Pencil className="h-4 w-4" /> Update Note
      </>
    ) : (
      <>
        <Plus className="h-4 w-4" /> Add Note
      </>
    )}
  </button>

  {/* Mic Button - Naya wala */}
  <button
    type="button"
    onClick={toggleRecording}
    disabled={!recognition}
    className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold rounded-lg transition-all cursor-pointer border ${
      isRecording
        ? 'bg-red-600 hover:bg-red-550 border-red-600 text-white animate-pulse shadow-lg shadow-red-600/20'
        : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
    } ${!recognition ? 'opacity-50 cursor-not-allowed' : ''}`}
    title={isRecording ? "Stop Recording" : "Start Voice Input"}
  >
    {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    {isRecording ? 'Stop' : 'Mic'}
  </button>

  {/* Cancel Button */}
  {editingNoteId && (
    <button
      type="button"
      onClick={cancelEditing}
      className="flex-1 sm:flex-initial flex items-center justify-center gap-2 py-2.5 px-6 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-sm font-bold text-slate-700 dark:text-slate-300 rounded-lg transition-all cursor-pointer"
    >
      Cancel
    </button>
  )}
</div>
            

          </form>
        </section>

        {/* Notes Grid Display */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-850 pb-2 transition-colors">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Your Saved Notes</h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-455 rounded-full transition-colors">
              {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
            </span>
          </div>

          {loading ? (
            /* Skeleton Loading Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-855 rounded-xl p-5 flex flex-col gap-4 animate-pulse">
                  <div className="h-5 bg-slate-200 dark:bg-slate-850 rounded w-2/3" />
                  <div className="space-y-2">
                    <div className="h-3 bg-slate-200 dark:bg-slate-850 rounded w-full" />
                    <div className="h-3 bg-slate-200 dark:bg-slate-855 rounded w-5/6" />
                  </div>
                  <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-850 flex justify-between items-center">
                    <div className="h-3 bg-slate-200 dark:bg-slate-850 rounded w-1/3" />
                    <div className="h-8 bg-slate-200 dark:bg-slate-855 rounded w-8" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredNotes.length > 0 ? (
            /* Notes Grid List */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredNotes.map((note) => (
                <div 
                  key={note._id} 
                  className={`group border ${editingNoteId === note._id ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200 dark:border-slate-855'} bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 rounded-xl p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden`}
                >
                  <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/10 transition-all duration-300" />
                  <h3 className="font-bold text-inherit text-base truncate pr-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {note.title}
                  </h3>
                  <p className="text-slate-650 dark:text-slate-350 text-sm whitespace-pre-wrap leading-relaxed flex-1 break-words">
                    {note.content}
                  </p>
                  <div className="mt-auto pt-3 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between transition-colors">
                    <span className="text-[10px] text-slate-500 font-semibold">
                      {formatDate(note.createdAt)}
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => startEditing(note)}
                        disabled={isSubmitting}
                        className={`p-1.5 bg-slate-105 hover:bg-indigo-150/40 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 text-slate-550 dark:text-slate-400 hover:text-indigo-650 dark:hover:text-indigo-400 hover:border-indigo-200 dark:hover:border-indigo-900 rounded-lg transition-all cursor-pointer ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title="Edit Note"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(note._id)}
                        disabled={isSubmitting}
                        className={`p-1.5 bg-slate-105 hover:bg-red-150/40 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 text-slate-550 dark:text-slate-400 hover:text-red-650 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900 rounded-lg transition-all cursor-pointer ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                        title="Delete Note"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Empty State */
            <div className="bg-white/50 dark:bg-slate-900/40 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl py-12 px-4 flex flex-col items-center justify-center text-center gap-4 animate-in fade-in duration-300 transition-colors">
              <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-full">
                {searchTerm ? (
                  <Search className="h-8 w-8 text-slate-400 dark:text-slate-500" />
                ) : (
                  <FileText className="h-8 w-8 text-slate-400 dark:text-slate-500" />
                )}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  {searchTerm ? "No notes match your search" : "No notes found"}
                </h3>
                <p className="text-sm text-slate-550 dark:text-slate-400 max-w-sm mt-1 mx-auto">
                  {searchTerm 
                    ? `We couldn't find any notes matching "${searchTerm}". Try checking your spelling or look for a different keyword.`
                    : "Create your first private note using the form above to save it here."
                  }
                </p>
              </div>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition-all cursor-pointer shadow-sm shadow-indigo-650/15"
                >
                  Clear Search
                </button>
              )}
            </div>
          )}
        </section> 

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-900 py-6 text-center text-xs text-slate-500 transition-colors">
        <p>&copy; {new Date().getFullYear()} MERN Notes App. Built with React, Tailwind v4, Express, and NeDB.</p>
      </footer>
    </div>
  );
}

export default App;
