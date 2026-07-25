import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.storycircle.ios',
  appName: 'StoryCircle',
  webDir: 'dist/client',
  server: {
    url: 'https://site-qbb03wx7h-t-b.vercel.app',
    cleartext: false,
    allowNavigation: ['site-qbb03wx7h-t-b.vercel.app']
  },
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    scheme: 'StoryCircle'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#E0E6E2",
      showSpinner: false
    },
    StatusBar: {
      style: 'dark',
      backgroundColor: "#E0E6E2"
    }
  }
};

export default config;
