# Trace — Real Maps + Location Infrastructure

## Included
- Real interactive OpenStreetMap map powered by Leaflet loaded in the browser.
- Saved visit coordinates are rendered as real map markers.
- Browser GPS permission and live `watchPosition` tracking.
- Location samples saved to Supabase `public.location_events`.
- Sampling is privacy-conscious: a sample is saved at most once per minute or after ~50m movement.
- GPS accuracy, speed and heading are stored when the browser provides them.
- Manual visit creation attempts to capture the user's current coordinates.
- `visits.location_accuracy_m` and `visits.detected_at` are ready for automatic-stop logic.

## Important platform limitation
Browser geolocation is not a reliable replacement for native background location. A production Trace mobile app should use iOS/Android background location and geofencing for always-on automatic visit detection. The current web implementation deliberately requires the user to enable location tracking and only tracks while the Trace page is active.

## Map provider
The current implementation uses OpenStreetMap tiles through Leaflet. Attribution is shown on the map. For high-volume production traffic, move to a dedicated tile provider and configure a proper usage policy.
