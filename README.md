# SchoolHealth

This project is set up to run as both a mobile app and a web app.

## Project structure

- backend/ - Express API and MySQL integration
- mobile/ - Expo app that runs on Android, iOS, and web

## Run the app

From the project root:

```bash
npm run backend
npm run web
```

For the mobile app:

```bash
npm run mobile
```

## Platform commands

```bash
npm run mobile:android
npm run mobile:ios
npm run mobile:web
```

## Notes

- The Expo app in `mobile/` already supports Android, iOS, and web via React Native Web.
- The web build was validated successfully with Expo export.
- The backend is expected at `http://localhost:8084` by default unless you configure a different API URL in `mobile/.env`.

## Backend configuration

Copy `backend/.env.example` to `backend/.env` and update the values for your local MySQL and JWT settings before starting the API.
