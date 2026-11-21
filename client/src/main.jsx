import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from './components/ui.jsx';
import './index.css';
import { loadBackendConfig } from './lib/api.js';
import History from './pages/History.jsx';
import Interview from './pages/Interview.jsx';
import Landing from './pages/Landing.jsx';
import Lobby from './pages/Lobby.jsx';
import Problems from './pages/Problems.jsx';
import Report from './pages/Report.jsx';

// The backend address may be overridden at runtime, so resolve it before anything makes a request.
loadBackendConfig().finally(() => {
  createRoot(document.getElementById('root')).render(
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/problems" element={<Problems />} />
        <Route path="/problems/:slug" element={<Lobby />} />
        <Route path="/history" element={<History />} />
        <Route path="/interview/:id" element={<Interview />} />
        <Route path="/report/:id" element={<Report />} />
        <Route path="*" element={<Landing />} />
      </Routes>
      <Toaster />
    </BrowserRouter>,
  );
});
