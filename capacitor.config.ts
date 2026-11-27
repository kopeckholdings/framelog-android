import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.framelog.app',
  appName: 'FrameLog',
  webDir: 'dist',
  backgroundColor: '#0C0E13',
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
  android: {
    backgroundColor: '#0C0E13',
    allowMixedContent: false,
  },
};

export default config;
