# SchoolHealth Mobile

This folder contains a minimal Expo-based React Native starter for the SchoolHealth project.

Quick start

1. Install Expo CLI if you don't have it:

```bash
npm install -g expo-cli
```

2. Install dependencies:

```bash
cd mobile
npm install
```

3. Run the app:

```bash
npm start
```

You can open on an Android emulator/device with `npm run android`, on iOS with `npm run ios` (macOS only), or in a browser with `npm run web`.

Next steps

- Add navigation and screens
- Connect to the backend API
- Add assets and styling

## Backend URL

For local development, the app tries the current Expo host IP first, then the
configured URL, and then Android emulator/local defaults. The selected host is
cached in `AsyncStorage`. For
students to connect from outside the development network, deploy the backend
to a stable public HTTPS URL and set `EXPO_PUBLIC_API_BASE_URL` to that URL
before building the mobile app. `EXPO_PUBLIC_API_URL` is also accepted for
older builds. A changing local network address cannot serve as a
reliable production server address.
