# Portfolio Lens Mobile

React Native mobile companion for Portfolio Lens.

## Features

- Portfolio overview with real-time prices
- Quick portfolio check widget
- Push notifications for price alerts
- Transaction history viewer
- Holdings table with P&L
- Import from exchange APIs

## Tech Stack

- React Native 0.74+
- Expo (optional, for rapid prototyping)
- React Navigation
- React Native Chart Kit
- AsyncStorage for local data

## Project Structure

```
mobile/
├── src/
│   ├── components/     # Reusable UI components
│   ├── screens/        # App screens
│   ├── navigation/     # Navigation config
│   ├── utils/          # Shared utilities (ported from web)
│   ├── hooks/          # Custom React hooks
│   └── types.ts        # TypeScript types
├── App.tsx             # Entry point
├── app.json            # Expo config
└── package.json
```

## Setup

```bash
cd mobile
npm install
npx expo start
```

## API Connection

The mobile app connects to the same exchange API proxy server as the web app.
Set the `API_BASE_URL` in your environment to point to your proxy server.

```
API_BASE_URL=http://your-server:3001
```
