import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { TaskProvider } from './context/TaskContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import './tailwind.css';
import './styles.css';
import './charts.css';
import './task-actions.css';
import './redesign.css';
import './auth.css';
import './dark-theme.css';
import './kanban.css';
import './notifications.css';
import './habits.css';
import './task-status.css';
import './date-picker.css';
import './calendar-page.css';
import './push-notifications.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><AuthProvider><ThemeProvider><TaskProvider><App /></TaskProvider></ThemeProvider></AuthProvider></BrowserRouter></React.StrictMode>,
);
