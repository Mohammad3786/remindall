import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mohammad3786.remindall',
  appName: 'RemindAll',
  webDir: 'dist',
  backgroundColor: '#0f1112',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
