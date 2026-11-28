import { App as Native } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LangProvider } from './i18n';
import { DataProvider } from './store/app-data';
import { App } from './ui/app';
import { back, canGoBack, currentPath } from './ui/router';
import './styles.css';

// Android's back button walks the app's own screens; on the library it leaves the app.
if (Capacitor.isNativePlatform()) {
  void Native.addListener('backButton', () => {
    if (canGoBack()) history.back();
    else if (currentPath() !== '/') back('/');
    else void Native.exitApp();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <DataProvider>
        <App />
      </DataProvider>
    </LangProvider>
  </StrictMode>,
);
