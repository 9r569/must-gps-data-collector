# MUST GPS Data Collector

A standalone, local-first field tool for collecting GPS data for the MUST Venue Finder project. It is separate from the main Venue Finder website and its Admin dashboard.

## Features

- Capture Building GPS coordinates.
- Capture Venue GPS coordinates and associate each venue with a Building, optional Wing, Floor, and venue code.
- Record walking paths using continuous GPS updates.
- Preview captured coordinates and path points on an OpenStreetMap map.
- Save records in the browser using IndexedDB.
- Export all collected records to JSON and import a previous JSON export.

## Run locally

Install Node.js, then run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Field collection notes

1. Load the website before going offline.
2. Allow location permission and enable the phone's Location/GPS.
3. For each Building and Venue, stand near the correct location and capture coordinates. Repeat readings if accuracy is poor.
4. For walking paths, start recording, walk the real pedestrian route, then stop recording and save it.
5. Keep the browser tab open and the phone awake while recording a path. Mobile browsers may pause GPS tracking in the background or when the screen is locked.
6. Export the JSON file regularly and keep a backup.

## Offline and security notes

- GPS capture and IndexedDB records can work offline after the app has loaded.
- OpenStreetMap tiles require an internet connection and may not appear offline.
- Browser geolocation on a deployed website generally requires HTTPS.
- Data is stored in this browser on this device. Clearing browser site data can erase records; export backups.
- Importing JSON replaces the records currently stored in this browser.

## Data handoff

Use **My Records → Export JSON** after field mapping. The exported JSON contains Building coordinates, Venue coordinates, and Walking Path coordinate arrays. Provide that JSON file for integration into the main MUST Venue Finder database and map.
