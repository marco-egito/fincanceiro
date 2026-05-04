import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './css/styles.css';
import './css/base.css';
import './css/layout.css';
import './css/mobile.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
