/**
 * Nearby health facilities from OpenStreetMap (Overpass) and place search (Nominatim).
 * The location is used for one request and never stored or logged.
 */
export type Facility = { id: string; name: string; kind: "Hospital" | "Clinic" | "Health centre"; lat: number; lng: number; km: number; phone?: string; website?: string; address?: string; ownership?: "Public" | "Private"; emergency: boolean; cancer: boolean; services: string[] };
export type Place = { label: string; lat: number; lng: number };

/** Public Overpass servers, tried in turn: any one can be busy or refuse a cloud address. */
const OVERPASS = () => (process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]);
const NOMINATIM = () => process.env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org";
const AGENT = "Anidaso cancer information site (hospital finder)";
const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 10 * 60_000;

export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
const valid = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const data = await load();
  cache.set(key, { at: Date.now(), data });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return data;
}

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
const ONC = /oncolog|cancer|radiotherap/i;
export function toFacility(e: El, from: { lat: number; lng: number }): Facility | null {
  const t = e.tags ?? {}, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  const name = t.name ?? t["name:en"];
  if (!name || lat === undefined || lng === undefined) return null;
  const type = t.amenity ?? t.healthcare ?? "";
  const own = (t["operator:type"] ?? t.ownership ?? "").toLowerCase();
  const spec = (t["healthcare:speciality"] ?? "").split(";").map((x) => x.trim()).filter(Boolean);
  const cancer = ONC.test(spec.join(" ")) || ONC.test(name);
  return {
    id: `${e.type}/${e.id}`, name, lat, lng, km: Math.round(km(from, { lat, lng }) * 10) / 10,
    kind: type === "hospital" ? "Hospital" : type === "clinic" ? "Clinic" : "Health centre",
    phone: t.phone ?? t["contact:phone"], website: t.website ?? t["contact:website"],
    address: [t["addr:street"], t["addr:city"]].filter(Boolean).join(", ") || undefined,
    ownership: /public|government|state/.test(own) ? "Public" : /private|ngo|religious|charit/.test(own) ? "Private" : undefined,
    emergency: t.emergency === "yes", cancer,
    services: [...new Set([...(cancer ? ["Cancer care"] : []), ...(t.emergency === "yes" ? ["Emergency"] : []), ...spec.slice(0, 4).map((s) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()))])],
  };
}

/** Hospitals and clinics within the radius, nearest first, hospitals before clinics at the same distance. */
export async function nearby(lat: number, lng: number, radiusKm = 25): Promise<Facility[] | null> {
  if (!valid(lat, lng)) return null;
  const from = { lat, lng }, r = Math.min(50, Math.max(2, radiusKm)) * 1000;
  const key = `n:${lat.toFixed(2)},${lng.toFixed(2)},${r}`;
  try {
    const els = await cached(key, async () => {
      // One light query: the area filter first, hospitals and clinics only. Heavy queries time out on public servers.
      const q = `[out:json][timeout:15];nwr(around:${r},${lat},${lng})["amenity"~"^(hospital|clinic)$"];out center tags 150;`;
      for (const url of OVERPASS()) {
        try {
          const res = await fetch(url, { method: "POST", body: new URLSearchParams({ data: q }), headers: { "user-agent": AGENT, accept: "application/json", "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(12_000) });
          if (res.ok) return ((await res.json()) as { elements: El[] }).elements;
          console.warn("places: overpass answered", new URL(url).host, res.status); // never the location
        } catch (e) { console.warn("places: overpass failed", new URL(url).host, (e as Error).name); }
      }
      throw new Error("no overpass server answered");
    });
    const seen = new Set<string>();
    return els.map((e) => toFacility(e, from)).filter((f): f is Facility => Boolean(f))
      .filter((f) => { const k = f.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => a.km - b.km || (a.kind === "Hospital" ? -1 : 1)).slice(0, 40);
  } catch { return null; }
}

/** Look up a town or address in Ghana. */
export async function geocode(q: string): Promise<Place[] | null> {
  const text = q.trim().slice(0, 120);
  if (text.length < 2) return [];
  try {
    return await cached(`g:${text.toLowerCase()}`, async () => {
      const u = new URL("/search", NOMINATIM());
      u.search = new URLSearchParams({ q: text, format: "jsonv2", countrycodes: "gh", limit: "5", addressdetails: "0" }).toString();
      const res = await fetch(u, { headers: { "user-agent": AGENT, "accept-language": "en" }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) { console.warn("places: nominatim answered", res.status); throw new Error(`nominatim ${res.status}`); }
      return ((await res.json()) as { display_name: string; lat: string; lon: string }[]).map((p) => ({ label: p.display_name, lat: Number(p.lat), lng: Number(p.lon) })).filter((p) => valid(p.lat, p.lng));
    });
  } catch { return null; }
}
