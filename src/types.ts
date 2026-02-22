// ── API shapes ────────────────────────────────────────────────────────────────

export interface MapData {
  name: string;
  /** nanoseconds between pixel placements (the cooldown) */
  timeout: number;
  /** number of rows */
  ni: number;
  /** number of columns */
  nj: number;
}

export interface InitResponse {
  api_key: string;
  ni: number;
  nj: number;
  timeout: number;
  /** 3D array organized as data[row][col] = [r, g, b] */
  data: number[][][];
}

export interface PixelPayload {
  i: number; // row
  j: number; // column
  r: number;
  g: number;
  b: number;
}

/**
 * Returned by GET /{map}/deltas
 * deltas: array of [i, j, r, g, b] tuples — the first call returns the full
 * canvas state, subsequent calls return only what changed since last call.
 */
export interface DeltasResponse {
  ni: number;
  nj: number;
  deltas: [number, number, number, number, number][];
}

// ── Navigation ────────────────────────────────────────────────────────────────

export type RootStackParamList = {
  MapList: undefined;
  Canvas: { mapName: string; initData: InitResponse };
};
