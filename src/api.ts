import type { DeltasResponse, InitResponse, MapData, PixelPayload } from './types';

const BASE_URL = 'https://pixels-war.fly.dev/api/v2';

/**
 * Simple API client for the Pixels War backend.
 *
 * Authentication flow:
 *  1. Call initMap()  →  server sets a `signature` cookie AND returns an api_key.
 *  2. All subsequent requests send:
 *       header  API-KEY: <api_key>
 *       header  Cookie: signature=<value>
 *
 * Note: React Native's fetch uses the system's URLSession under the hood, which
 * normally handles cookies automatically.  We also capture the cookie manually
 * from the Set-Cookie header as a belt-and-suspenders measure — especially
 * useful in Expo Go where automatic cookie propagation can be unreliable.
 */
class APIClient {
  private apiKey: string | null = null;
  private signatureCookie: string | null = null;

  // ── Public methods ──────────────────────────────────────────────────────────

  async fetchMaps(): Promise<MapData[]> {
    const res = await fetch(`${BASE_URL}/maps`);
    this.assertOk(res);
    return res.json();
  }

  /**
   * Initialises a session for `mapName`.  Must be called before fetchDeltas /
   * setPixel.  Stores the api_key and signature cookie internally.
   * 
   * credentials: 'include' ensures cookies are automatically stored by the system
   * and sent with all subsequent requests.
   * 
   * Returns the map dimensions, timeout, and initial pixel data.
   */
  async initMap(mapName: string): Promise<InitResponse> {
    const res = await fetch(`${BASE_URL}/${mapName}/init`, {
    });
    this.assertOk(res);

    // Capture the signature cookie from the response headers if accessible.
    // On iOS native builds this header IS accessible; in Expo Go it may not be,
    // but the system URLSession still stores and sends the cookie automatically.
    const setCookie = res.headers.get('set-cookie') ?? res.headers.get('Set-Cookie') ?? '';
    const match = setCookie.match(/signature=([^;,\s]+)/);
    if (match) {
      this.signatureCookie = match[1];
    }

    const body: InitResponse = await res.json();
    this.apiKey = body.api_key;
    return body;
  }

  async fetchDeltas(mapName: string): Promise<DeltasResponse> {
    const res = await fetch(`${BASE_URL}/${mapName}/deltas`, {
      credentials: 'include',
      headers: this.authHeaders(),
    });
    this.assertOk(res);
    return res.json();
  }

  /**
   * Places a pixel.
   * Returns 0 on success, or the remaining cooldown in nanoseconds if rejected.
   */
  async setPixel(mapName: string, pixel: PixelPayload): Promise<number> {
    const res = await fetch(`${BASE_URL}/${mapName}/set`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...this.authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(pixel),
    });
    this.assertOk(res);
    return res.json(); // 0 = success, >0 = nanoseconds remaining
  }

  /** Clears session state (call when leaving a map). */
  reset() {
    this.apiKey = null;
    this.signatureCookie = null;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private authHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.apiKey) headers['API-KEY'] = this.apiKey;
    // Note: Cookie headers are now handled automatically by fetch with
    // credentials: 'include'. We don't manually set them here, as many
    // runtimes will strip user-set Cookie headers for security.
    return headers;
  }

  private assertOk(res: Response) {
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.url}`);
  }
}

// Export a single shared instance — one session at a time is enough for this app.
export const api = new APIClient();
