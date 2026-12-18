import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LanguageProvider } from './i18n/LanguageContext';
import { NavConfigProvider } from './i18n/NavConfig';

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <LanguageProvider>
        <NavConfigProvider>
          <App />
        </NavConfigProvider>
      </LanguageProvider>
    </React.StrictMode>
  );
}