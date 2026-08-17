import { NextRequest, NextResponse } from 'next/server';

const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get('lat'));
  const lon = Number(searchParams.get('lon'));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 });
  }

  const url = new URL(NOMINATIM);
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('zoom', '18');
  url.searchParams.set('addressdetails', '1');

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Trace/1.0 (location-memory app)' },
      next: { revalidate: 86400 },
    });
    if (!response.ok) return NextResponse.json({ error: 'Place lookup unavailable' }, { status: 502 });
    const data = await response.json();
    const a = data.address ?? {};
    const name = data.name || a.amenity || a.shop || a.tourism || a.leisure || a.building || a.road || a.suburb || a.city || a.town || 'Unknown place';
    const address = data.display_name || [a.road, a.suburb, a.city || a.town || a.village, a.country].filter(Boolean).join(', ');
    const category = a.amenity || a.shop || a.tourism || a.leisure || a.office || 'Other';
    return NextResponse.json({
      place_id: data.osm_id ? `${data.osm_type}:${data.osm_id}` : null,
      place_name: name,
      address,
      category,
      latitude: data.lat ? Number(data.lat) : lat,
      longitude: data.lon ? Number(data.lon) : lon,
      attribution: '© OpenStreetMap contributors',
    });
  } catch {
    return NextResponse.json({ error: 'Place lookup failed' }, { status: 502 });
  }
}
