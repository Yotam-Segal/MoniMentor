import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ChatProvider from './chat/ChatProvider.tsx';
import { readPreferences } from './lib/preferences.ts';
import './styles/styles.css';

// Opened without the address of a screen: start on the one chosen in the settings.
if (!window.location.hash) {
  window.history.replaceState(null, '', `#${readPreferences().startScreen}`);
}

createRoot(document.getElementById('root')).render(
  <ChatProvider>
    <App />
  </ChatProvider>
);
