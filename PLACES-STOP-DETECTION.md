# Places + Stop Detection

Trace now stores probable stops in `place_candidates` and processes each sampled location through `process_location_event`.

A candidate is considered a meaningful stop after at least 10 minutes inside an adaptive 35–100m radius. When the user moves outside that radius, Trace closes the candidate, reverse-geocodes the stop once, and converts it into an `automatic` visit.

The web app uses browser geolocation and therefore requires HTTPS plus explicit location permission. This is not a replacement for native background location; the mobile engine will later provide reliable background/geofencing behavior.

Place lookup is deliberately performed only when a candidate closes, rather than on every GPS sample. The current development provider is OpenStreetMap Nominatim via a server-side route with caching/identifying User-Agent. Nominatim's public service has strict capacity and usage requirements, including a maximum of one request/second and discouraging periodic reverse geocoding, so this provider should be replaceable for a production-scale deployment.
