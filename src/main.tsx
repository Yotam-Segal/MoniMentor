import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ChatProvider from './chat/ChatProvider.tsx';
import './styles/styles.css';

createRoot(document.getElementById('root')).render(
  <ChatProvider>
    <App />
  </ChatProvider>
);
