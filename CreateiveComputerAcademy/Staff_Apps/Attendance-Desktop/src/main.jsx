import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { WorkstationMonitorProvider } from './context/WorkstationMonitorContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <WorkstationMonitorProvider>
          <LanguageProvider>
            <App />
          </LanguageProvider>
        </WorkstationMonitorProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
);
