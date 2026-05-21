import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.sabios',
  appName: 'Sabios',
  webDir: 'www',
  server: {
    androidScheme: 'https',
  },
  // Custom URL scheme `sabios://` is handled at runtime by `@capacitor/app`'s
  // `appUrlOpen` event (see `app.component.ts`). The actual scheme registration
  // lives in the native projects (iOS Info.plist / Android AndroidManifest.xml).
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0b1d3a',
      androidSplashResourceName: 'splash',
      splashFullScreen: true,
      splashImmersive: true,
    },
    Keyboard: {
      resize: 'body',
    },
  },
};

export default config;
