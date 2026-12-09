import {
  ConnectorType,
  RouteCorridor,
  ServiceCentre,
  Station,
} from '../domain/types';

export interface LiveWeather {
  temperatureC: number;
  windSpeedKmh: number;
  humidityPercent: number;
  weatherCode: number;
  fetchedAt: string;
  source: string;
}

export interface AssistantStructuredQuery {
  intent:
    | 'find_charger'
    | 'range_check'
    | 'trip_plan'
    | 'service_or_faq'
    | 'unknown';
  maxPriceInr?: number;
  minPowerKw?: number;
  targetLocation?: string;
  sourceLocation?: string;
  socPercent?: number;
  preset?: 'balanced' | 'fastest' | 'cheapest' | 'most_reliable';
  keywords: string[];
}

export interface AssistantCitation {
  id: string;
  title: string;
  detail: string;
}

const CORRIDOR_ANCHORS = [
  { segment: 'Bengaluru Urban', km: 4, lat: 12.922, lng: 77.528 },
  { segment: 'Bidadi', km: 24, lat: 12.798, lng: 77.382 },
  { segment: 'Ramanagara', km: 42, lat: 12.716, lng: 77.281 },
  { segment: 'Channapatna', km: 54, lat: 12.652, lng: 77.206 },
  { segment: 'Maddur', km: 76, lat: 12.584, lng: 77.044 },
  { segment: 'Mandya', km: 98, lat: 12.522, lng: 76.895 },
  { segment: 'Srirangapatna', km: 126, lat: 12.424, lng: 76.683 },
  { segment: 'Mysuru', km: 142, lat: 12.313, lng: 76.641 },
] as const;

const KNOWN_PLACES: Record<
  string,
  { label: string; lat: number; lng: number }
> = {
  bengaluru: { label: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  bangalore: { label: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  kengeri: { label: 'Bengaluru (Kengeri)', lat: 12.9098, lng: 77.4828 },
  bidadi: { label: 'Bidadi', lat: 12.7985, lng: 77.3822 },
  ramanagara: { label: 'Ramanagara', lat: 12.7159, lng: 77.2816 },
  channapatna: { label: 'Channapatna', lat: 12.6518, lng: 77.2067 },
  maddur: { label: 'Maddur', lat: 12.5844, lng: 77.0439 },
  mandya: { label: 'Mandya', lat: 12.5218, lng: 76.8951 },
  srirangapatna: { label: 'Srirangapatna', lat: 12.4237, lng: 76.6829 },
  mysuru: { label: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  mysore: { label: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  'nandi hills': { label: 'Nandi Hills', lat: 13.3702, lng: 77.6835 },
  madikeri: { label: 'Madikeri (Coorg)', lat: 12.4244, lng: 75.7382 },
  coorg: { label: 'Madikeri (Coorg)', lat: 12.4244, lng: 75.7382 },
  hassan: { label: 'Hassan', lat: 13.0033, lng: 76.1004 },
  tumakuru: { label: 'Tumakuru', lat: 13.3379, lng: 77.1173 },
  delhi: { label: 'New Delhi', lat: 28.6139, lng: 77.209 },
  'new delhi': { label: 'New Delhi', lat: 28.6139, lng: 77.209 },
  bihar: { label: 'Patna, Bihar', lat: 25.5941, lng: 85.1376 },
  patna: { label: 'Patna, Bihar', lat: 25.5941, lng: 85.1376 },
  mumbai: { label: 'Mumbai', lat: 19.076, lng: 72.8777 },
  pune: { label: 'Pune', lat: 18.5204, lng: 73.8567 },
  chennai: { label: 'Chennai', lat: 13.0827, lng: 80.2707 },
  hyderabad: { label: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  kochi: { label: 'Kochi', lat: 9.9312, lng: 76.2673 },
  jaipur: { label: 'Jaipur', lat: 26.9124, lng: 75.7873 },
};

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function classifyCorridorAnchor(lat: number, lng: number): {
  corridorSegment: Station['corridorSegment'];
  kmFromBengaluru: number;
} {
  let closest: (typeof CORRIDOR_ANCHORS)[number] = CORRIDOR_ANCHORS[0];
  let minD = Infinity;
  for (const anchor of CORRIDOR_ANCHORS) {
    const d = haversineKm({ lat, lng }, { lat: anchor.lat, lng: anchor.lng });
    if (d < minD) {
      minD = d;
      closest = anchor;
    }
  }
  const distFromBlr = haversineKm({ lat: 12.922, lng: 77.528 }, { lat, lng });
  return {
    corridorSegment: closest.segment,
    kmFromBengaluru: Math.min(2500, Math.max(0, Math.round(distFromBlr * 1.12))),
  };
}

function parseOutputKw(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (!match) return fallback;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 2 && num <= 400 ? num : fallback;
}

function parseFeeInr(tags: Record<string, string>): number {
  const raw = tags.charge || tags['fee:amount'] || '';
  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (match) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 60) return val;
  }
  if (tags.fee === 'no') return 0;
  const hasDc =
    Boolean(tags['socket:type2_combo']) ||
    Boolean(tags['socket:ccs']) ||
    Boolean(tags['socket:chademo']) ||
    Boolean(tags['socket:gb_t']);
  return hasDc ? 16 : 10;
}

function parseOsmStation(el: OsmElement): Station | null {
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat === undefined || lng === undefined) return null;

  const tags = el.tags ?? {};
  const operator =
    tags.operator ||
    tags.brand ||
    tags.network ||
    'OpenStreetMap Listed Operator';
  const name =
    tags.name ||
    (tags.operator
      ? `${tags.operator} EV Charging Station`
      : `EV Charging Hub #${el.id}`);

  const connectors: {
    type: ConnectorType;
    powerKw: number;
    totalBays: number;
    availableBays: number;
  }[] = [];

  const ccsCount = Number(
    tags['socket:type2_combo'] || tags['socket:ccs'] || 0
  );
  if (
    ccsCount > 0 ||
    tags['socket:type2_combo'] === 'yes' ||
    tags['socket:ccs'] === 'yes'
  ) {
    const bays = Math.max(
      1,
      Math.min(8, Number.isFinite(ccsCount) && ccsCount > 0 ? ccsCount : 2)
    );
    connectors.push({
      type: 'CCS2',
      powerKw: parseOutputKw(
        tags['socket:type2_combo:output'] ||
          tags['socket:ccs:output'] ||
          tags.maxpower,
        60
      ),
      totalBays: bays,
      availableBays: bays,
    });
  }

  const type2Count = Number(tags['socket:type2'] || 0);
  if (type2Count > 0 || tags['socket:type2'] === 'yes') {
    const bays = Math.max(
      1,
      Math.min(8, Number.isFinite(type2Count) && type2Count > 0 ? type2Count : 2)
    );
    connectors.push({
      type: 'Type 2',
      powerKw: parseOutputKw(tags['socket:type2:output'], 7.4),
      totalBays: bays,
      availableBays: bays,
    });
  }

  const chademoCount = Number(tags['socket:chademo'] || 0);
  if (chademoCount > 0 || tags['socket:chademo'] === 'yes') {
    const bays = Math.max(
      1,
      Math.min(
        4,
        Number.isFinite(chademoCount) && chademoCount > 0 ? chademoCount : 1
      )
    );
    connectors.push({
      type: 'CHAdeMO',
      powerKw: parseOutputKw(tags['socket:chademo:output'], 50),
      totalBays: bays,
      availableBays: bays,
    });
  }

  const gbtCount = Number(tags['socket:gb_t'] || tags['socket:gbt'] || 0);
  if (gbtCount > 0 || tags['socket:gb_t'] === 'yes') {
    const bays = Math.max(
      1,
      Math.min(4, Number.isFinite(gbtCount) && gbtCount > 0 ? gbtCount : 1)
    );
    connectors.push({
      type: 'GB/T',
      powerKw: parseOutputKw(tags['socket:gb_t:output'], 60),
      totalBays: bays,
      availableBays: bays,
    });
  }

  if (connectors.length === 0) {
    const cap = Number(tags.capacity || 2);
    const bays = Math.max(
      1,
      Math.min(6, Number.isFinite(cap) && cap > 0 ? cap : 2)
    );
    connectors.push(
      { type: 'CCS2', powerKw: 50, totalBays: bays, availableBays: bays },
      { type: 'Type 2', powerKw: 7.4, totalBays: 1, availableBays: 1 }
    );
  }

  const addressParts = [
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:city'] || tags['addr:district'],
    tags['addr:postcode'],
  ].filter(Boolean);

  const { corridorSegment, kmFromBengaluru } = classifyCorridorAnchor(lat, lng);
  const address =
    addressParts.length > 0
      ? addressParts.join(', ')
      : `${corridorSegment}, NH Corridor, India`;

  const amenities: string[] = [];
  if (tags.opening_hours === '24/7') amenities.push('Open 24x7');
  if (tags.wheelchair === 'yes') amenities.push('Accessible');
  if (tags.covered === 'yes') amenities.push('Covered Bay');
  if (tags.authentication) amenities.push(`Auth: ${tags.authentication}`);
  if (amenities.length === 0) amenities.push('Public Highway Access');

  const isDisused =
    tags.disused === 'yes' ||
    tags.operational_status === 'closed' ||
    tags.access === 'no';

  return {
    id: `osm_${el.type}_${el.id}`,
    name: name.slice(0, 140),
    operator: operator.slice(0, 80),
    corridorSegment,
    kmFromBengaluru,
    address: address.slice(0, 240),
    location: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) },
    status: isDisused ? 'offline' : 'online',
    connectors: connectors.slice(0, 6),
    pricePerKwhInr: parseFeeInr(tags),
    amenities: amenities.slice(0, 10),
    open24x7: tags.opening_hours === '24/7' || !tags.opening_hours,
    historicalSuccessCount: 0,
    historicalFailureCount: 0,
    downtimeHoursLast30d: 0,
    checkIns: [],
    installedAt: new Date().toISOString().slice(0, 10),
    source: 'osm_overpass',
    isDemoData: false,
  };
}

async function queryOverpassDirect(
  query: string
): Promise<{ elements?: OsmElement[] }> {
  const controllers = OVERPASS_ENDPOINTS.map(() => new AbortController());
  const timer = setTimeout(() => {
    controllers.forEach((c) => c.abort(new Error('Overpass timeout')));
  }, 16000);

  try {
    return await Promise.any(
      OVERPASS_ENDPOINTS.map(async (endpoint, idx) => {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type':
              'application/x-www-form-urlencoded;charset=UTF-8',
            Accept: 'application/json',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: controllers[idx].signal,
        });
        if (!res.ok) {
          throw new Error(`Overpass HTTP ${res.status}`);
        }
        const json = (await res.json()) as { elements?: OsmElement[] };
        controllers.forEach((c, j) => {
          if (j !== idx) c.abort();
        });
        return json;
      })
    );
  } finally {
    clearTimeout(timer);
  }
}

async function geocodePlaceDirect(
  query: string
): Promise<{ label: string; lat: number; lng: number }> {
  const normalized = query.trim().toLowerCase();
  for (const [key, coords] of Object.entries(KNOWN_PLACES)) {
    if (normalized === key || normalized.includes(key)) {
      return coords;
    }
  }

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=1&q=${encodeURIComponent(
    query.trim()
  )}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    throw new Error(`Location search returned HTTP ${res.status}`);
  }
  const results = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
  }>;
  if (!results || results.length === 0) {
    throw new Error(`Could not find location "${query}" in India.`);
  }
  return {
    label: results[0].display_name.split(',')[0].trim(),
    lat: Number(results[0].lat),
    lng: Number(results[0].lon),
  };
}

let browserStationsCache: { fetchedAt: string; stations: Station[] } | null =
  null;
let browserCentresCache: {
  fetchedAt: string;
  centres: ServiceCentre[];
} | null = null;

async function fetchBackendOrFallback<T>(
  url: string,
  init: RequestInit | undefined,
  fallback: () => Promise<T>
): Promise<T> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    // Static hosts (e.g. Netlify) return 404 or SPA HTML for /api/* routes -> run direct CORS fallback cleanly
    if (res.status === 404 || res.status === 405 || !isJson) {
      return await fallback();
    }

    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      // If local/proxy server returned a 5xx upstream failure, try direct browser CORS as resilience
      if (res.status >= 500) {
        try {
          return await fallback();
        } catch {
          throw new Error(data.error || `Request failed (${res.status})`);
        }
      }
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err instanceof TypeError) {
      // Network/connection failure hitting relative /api -> fall back directly to public CORS APIs
      return await fallback();
    }
    throw err;
  }
}

function deterministicParseAssistant(
  message: string,
  defaultSocPercent = 55
): AssistantStructuredQuery {
  const lower = message.toLowerCase();
  const socMatch = lower.match(/(\d{1,3})\s*%/);
  const socPercent = socMatch
    ? Math.min(100, Math.max(0, Number(socMatch[1])))
    : defaultSocPercent;

  const priceMatch = lower.match(/(?:under|below|less than|<=?)\s*(?:₹|inr|rs\.?)?\s*(\d{1,3})/);
  const maxPriceInr = priceMatch ? Number(priceMatch[1]) : undefined;

  const kwMatch = lower.match(/(\d{2,3})\s*kw/);
  const minPowerKw = kwMatch
    ? Number(kwMatch[1])
    : lower.includes('fast') || lower.includes('dc')
    ? 30
    : undefined;

  let preset: AssistantStructuredQuery['preset'] = 'balanced';
  if (lower.includes('cheap') || maxPriceInr !== undefined) preset = 'cheapest';
  else if (lower.includes('fast') || lower.includes('quick')) preset = 'fastest';
  else if (lower.includes('reliab') || lower.includes('trust'))
    preset = 'most_reliable';

  const cities = Object.keys(KNOWN_PLACES).filter((k) => lower.includes(k));
  const targetLocation =
    cities.length > 0 ? KNOWN_PLACES[cities[cities.length - 1]].label : 'Mysuru';
  const sourceLocation =
    cities.length > 1 ? KNOWN_PLACES[cities[0]].label : 'Bengaluru';

  let intent: AssistantStructuredQuery['intent'] = 'service_or_faq';
  if (
    lower.includes('trip') ||
    lower.includes('route') ||
    lower.includes('plan') ||
    lower.includes('way to') ||
    lower.includes('drive to')
  ) {
    intent = lower.includes('charger') && !lower.includes('plan')
      ? 'find_charger'
      : 'trip_plan';
  } else if (
    lower.includes('charger') ||
    lower.includes('station') ||
    lower.includes('plug') ||
    lower.includes('ccs')
  ) {
    intent = 'find_charger';
  } else if (
    lower.includes('how far') ||
    lower.includes('range') ||
    lower.includes('battery is') ||
    lower.includes('soc')
  ) {
    intent = 'range_check';
  }

  return {
    intent,
    maxPriceInr,
    minPowerKw,
    targetLocation,
    sourceLocation,
    socPercent,
    preset,
    keywords: lower
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 8),
  };
}

export const liveApi = {
  async fetchLiveStations(forceRefresh = false): Promise<{
    stations: Station[];
    fetchedAt: string;
  }> {
    return fetchBackendOrFallback(
      `/api/stations/live${forceRefresh ? '?refresh=1' : ''}`,
      undefined,
      async () => {
        if (!forceRefresh && browserStationsCache) {
          return browserStationsCache;
        }
        const overpassQuery = `
          [out:json][timeout:14];
          node["amenity"="charging_station"](12.24,76.54,13.06,77.75);
          out 120;
        `;
        const json = await queryOverpassDirect(overpassQuery);
        const stations = (json.elements ?? [])
          .map(parseOsmStation)
          .filter((s): s is Station => s !== null);
        const result = {
          stations,
          fetchedAt: new Date().toISOString(),
        };
        browserStationsCache = result;
        return result;
      }
    );
  },

  async fetchStationsAlongWaypoints(
    waypoints: Array<{ location: { lat: number; lng: number } }>
  ): Promise<Station[]> {
    if (waypoints.length === 0) return [];
    const step = Math.max(1, Math.floor(waypoints.length / 6));
    const sampled = waypoints.filter((_, idx) => idx % step === 0).slice(0, 6);
    const clauses = sampled
      .map(
        (w) =>
          `node["amenity"="charging_station"](around:28000,${w.location.lat.toFixed(
            4
          )},${w.location.lng.toFixed(4)});`
      )
      .join('\n');
    const query = `[out:json][timeout:14];(\n${clauses}\n);out 120;`;
    const json = await queryOverpassDirect(query);
    return (json.elements ?? [])
      .map(parseOsmStation)
      .filter((s): s is Station => s !== null);
  },

  async fetchLiveServiceCentres(forceRefresh = false): Promise<{
    centres: ServiceCentre[];
    fetchedAt: string;
  }> {
    return fetchBackendOrFallback(
      `/api/service-centres/live${forceRefresh ? '?refresh=1' : ''}`,
      undefined,
      async () => {
        if (!forceRefresh && browserCentresCache) {
          return browserCentresCache;
        }
        const overpassQuery = `
          [out:json][timeout:14];
          node["shop"~"car_repair|car"](12.24,76.54,13.06,77.75);
          out 40;
        `;
        const json = await queryOverpassDirect(overpassQuery);
        const centres = (json.elements ?? [])
          .map((el): ServiceCentre | null => {
            const lat = el.lat ?? el.center?.lat;
            const lng = el.lon ?? el.center?.lon;
            const tags = el.tags ?? {};
            if (lat === undefined || lng === undefined || !tags.name) {
              return null;
            }
            const anchor = classifyCorridorAnchor(lat, lng);
            const brandTag = tags.brand || tags.name;
            const brands = ['Tata', 'MG', 'Mahindra', 'Hyundai', 'BYD'].filter(
              (b) => brandTag.toLowerCase().includes(b.toLowerCase())
            );
            return {
              id: `osm_svc_${el.type}_${el.id}`,
              name: tags.name.slice(0, 120),
              brandSupport:
                brands.length > 0 ? brands : ['Multi-Brand EV & Diagnostics'],
              city: tags['addr:city'] || anchor.corridorSegment,
              corridorSegment: anchor.corridorSegment,
              address:
                [tags['addr:street'], tags['addr:suburb'], tags['addr:city']]
                  .filter(Boolean)
                  .join(', ') || `${anchor.corridorSegment}, Karnataka`,
              phone:
                tags.phone || tags['contact:phone'] || 'Phone unlisted on OSM',
              location: {
                lat: Number(lat.toFixed(6)),
                lng: Number(lng.toFixed(6)),
              },
              evCertifiedBays: Number(tags.capacity || 4) || 4,
              nextSlotLabel: 'Request via booking form',
              servicesOffered: [
                'Diagnostics & Inspection',
                'Thermal & Coolant Check',
                'Tyre, Brake & Alignment',
              ],
              source: 'osm_overpass',
              isDemoData: false,
            };
          })
          .filter((c): c is ServiceCentre => c !== null)
          .slice(0, 24);
        const result = { centres, fetchedAt: new Date().toISOString() };
        browserCentresCache = result;
        return result;
      }
    );
  },

  async fetchRoute(
    source: string,
    destination: string
  ): Promise<{ corridor: RouteCorridor }> {
    return fetchBackendOrFallback(
      '/api/routing/route',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, destination }),
      },
      async () => {
        const [src, dst] = await Promise.all([
          geocodePlaceDirect(source),
          geocodePlaceDirect(destination),
        ]);
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${src.lng},${src.lat};${dst.lng},${dst.lat}?overview=full&geometries=geojson&steps=false`;
        const osrmRes = await fetch(osrmUrl, {
          signal: AbortSignal.timeout(12000),
        });
        if (!osrmRes.ok) {
          throw new Error(`OSRM routing service returned HTTP ${osrmRes.status}`);
        }
        const osrmJson = (await osrmRes.json()) as {
          code: string;
          routes?: Array<{
            distance: number;
            duration: number;
            geometry: { coordinates: [number, number][] };
          }>;
        };
        const route = osrmJson.routes?.[0];
        if (!route || osrmJson.code !== 'Ok') {
          throw new Error('No drivable route found between those locations.');
        }

        const coords = route.geometry.coordinates;
        const geometry: [number, number][] = coords.map(([lng, lat]) => [
          lat,
          lng,
        ]);
        const distanceKm = Math.round(route.distance / 1000);
        const baseDriveMinutes = Math.round(route.duration / 60);

        const sampleCount = Math.min(18, Math.max(2, geometry.length));
        const waypoints = Array.from({ length: sampleCount }, (_, idx) => {
          const ptIdx =
            idx === sampleCount - 1
              ? geometry.length - 1
              : Math.floor((idx / (sampleCount - 1)) * (geometry.length - 1));
          const [lat, lng] = geometry[ptIdx];
          const kmFromStart = Math.round(
            (idx / (sampleCount - 1)) * distanceKm
          );
          const name =
            idx === 0
              ? src.label
              : idx === sampleCount - 1
              ? dst.label
              : `Route km ${kmFromStart}`;
          return { name, kmFromStart, location: { lat, lng } };
        });

        return {
          corridor: {
            id: `osrm-${src.label.toLowerCase().replace(/\W+/g, '-')}-${dst.label
              .toLowerCase()
              .replace(/\W+/g, '-')}`,
            source: src.label,
            destination: dst.label,
            distanceKm,
            baseDriveMinutes,
            elevationGainM: 0,
            waypoints,
            geometry,
            providerSource: 'osrm',
          },
        };
      }
    );
  },

  async fetchWeather(lat = 12.72, lng = 77.28): Promise<LiveWeather> {
    return fetchBackendOrFallback(
      `/api/weather?lat=${lat}&lng=${lng}`,
      undefined,
      async () => {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,wind_speed_10m,relative_humidity_2m,weather_code`;
        const wxRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!wxRes.ok) {
          throw new Error(`Open-Meteo returned HTTP ${wxRes.status}`);
        }
        const wxJson = (await wxRes.json()) as {
          current?: {
            temperature_2m?: number;
            wind_speed_10m?: number;
            relative_humidity_2m?: number;
            weather_code?: number;
          };
        };
        return {
          temperatureC: Math.round(wxJson.current?.temperature_2m ?? 28),
          windSpeedKmh: Math.round(wxJson.current?.wind_speed_10m ?? 10),
          humidityPercent: Math.round(wxJson.current?.relative_humidity_2m ?? 55),
          weatherCode: wxJson.current?.weather_code ?? 0,
          fetchedAt: new Date().toISOString(),
          source: 'open-meteo',
        };
      }
    );
  },

  async parseAssistantQuery(
    message: string,
    defaultSocPercent?: number
  ): Promise<{ structuredQuery: AssistantStructuredQuery }> {
    return fetchBackendOrFallback(
      '/api/assistant/parse',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, defaultSocPercent }),
      },
      async () => ({
        structuredQuery: deterministicParseAssistant(message, defaultSocPercent),
      })
    );
  },

  async explainAssistantResult(payload: {
    message: string;
    structuredQuery: AssistantStructuredQuery;
    engineSummary: string;
    citations: AssistantCitation[];
  }): Promise<{ reply: string }> {
    return fetchBackendOrFallback(
      '/api/assistant/explain',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      async () => {
        const lines = [payload.engineSummary];
        if (payload.citations.length > 0) {
          lines.push(
            '',
            'Matched records:',
            ...payload.citations
              .slice(0, 4)
              .map((c) => `• [${c.id}] ${c.title} — ${c.detail}`)
          );
        }
        return { reply: lines.join('\n') };
      }
    );
  },
};
