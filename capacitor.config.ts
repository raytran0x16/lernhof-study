import type { CapacitorConfig } from '@capacitor/cli';

// The phone app: the built bundle (dist/) inside the APK, opened from the phone's own storage.
// No server URL: the app itself never comes from the network; only its sync calls go out.
const config: CapacitorConfig = {
  appId: 'com.lernhof.study',
  appName: 'Lernhof',
  webDir: 'dist',
  android: {
    // A release build cannot be inspected from a computer (Capacitor's default, stated here).
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    // Capacitor 8: the page draws edge to edge and pads itself with env(safe-area-inset-*).
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover' },
  },
};

export default config;
