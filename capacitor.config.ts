import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.entrenous.couple",
  appName: "ENTRE NOUS",
  webDir: "out",
  android: {
    backgroundColor: "#FAF8F4",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: "#542535",
      showSpinner: false,
    },
  },
};

export default config;
