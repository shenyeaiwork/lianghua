/**
 * @file main.tsx
 * @author Claude Code
 * @date 2026-03-21
 * @description React 应用入口
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
