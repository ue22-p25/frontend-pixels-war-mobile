/**
 * CanvasScreen — the main "war" screen.
 *
 * Responsibilities:
 *  1. Poll GET /deltas every 2 s and forward the changes to <PixelCanvas>.
 *  2. Handle taps: send POST /set, apply the pixel optimistically, then enforce
 *     the cooldown timer so the UI matches server-side rate-limiting.
 *  3. Show the colour palette and a cooldown progress bar.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { api } from '../api';
import type { RootStackParamList } from '../types';
import { PixelCanvas, type PixelCanvasRef } from '../components/PixelCanvas';
import { ColorPalette, PALETTE, type RGB } from '../components/ColorPalette';

type Props = NativeStackScreenProps<RootStackParamList, 'Canvas'>;

export function CanvasScreen({ route, navigation }: Props) {
  const { mapName, initData } = route.params;
  const { width: screenWidth } = useWindowDimensions();

  // ── State ───────────────────────────────────────────────────────────────────

  const [selectedColor, setSelectedColor] = useState<RGB>(PALETTE[2]); // start red
  const [cooldownSec, setCooldownSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<PixelCanvasRef>(null);

  // ── Cooldown timer ───────────────────────────────────────────────────────────

  const cooldownInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCooldown = useCallback((nanoseconds: number) => {
    // Clear any running timer
    if (cooldownInterval.current) clearInterval(cooldownInterval.current);

    let remaining = nanoseconds / 1e9; // convert to seconds
    setCooldownSec(remaining);

    cooldownInterval.current = setInterval(() => {
      remaining -= 0.1;
      if (remaining <= 0) {
        remaining = 0;
        if (cooldownInterval.current) clearInterval(cooldownInterval.current);
      }
      setCooldownSec(remaining);
    }, 100);
  }, []);

  // ── Initialization: apply initial deltas from /init response ──────────────────

  useEffect(() => {
    // The 'data' field from /init is organized as data[row][col] = [r, g, b]
    // We need to convert it to deltas format: [[i, j, r, g, b], ...]
    const { data } = initData;

    if (!data || data.length === 0) return;

    const deltas: [number, number, number, number, number][] = [];
    
    // Convert data[i][j] = [r, g, b] to [[i, j, r, g, b], ...]
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      if (!row) continue;
      for (let j = 0; j < row.length; j++) {
        const pixel = row[j];
        if (!pixel || pixel.length < 3) continue;
        const [r, g, b] = pixel;
        deltas.push([i, j, r, g, b]);
      }
    }

    canvasRef.current?.applyDeltas(deltas);
  }, [initData]);

  // ── Delta polling ─────────────────────────────────────────────────────────

  useEffect(() => {
    let alive = true;

    async function poll() {
      while (alive) {
        try {
          const resp = await api.fetchDeltas(mapName);
          if (alive) canvasRef.current?.applyDeltas(resp.deltas);
        } catch (e) {
          // Silently swallow polling errors — we'll retry next cycle
          console.warn('delta poll error:', e);
        }
        // Wait 2 s before the next poll
        await new Promise<void>((resolve) => setTimeout(resolve, 2000));
      }
    }

    poll();
    return () => { alive = false; };
  }, [mapName]);

  // ── Pixel placement ────────────────────────────────────────────────────────

  const handleTap = useCallback(
    async (i: number, j: number) => {
      if (cooldownSec > 0) return; // still on cooldown, ignore

      const [r, g, b] = selectedColor;

      // Optimistic update — paint the pixel immediately for instant feedback
      canvasRef.current?.setPixel(i, j, r, g, b);

      try {
        const result = await api.setPixel(mapName, { i, j, r, g, b });
        // result = 0 → success; result > 0 → still cooling down (nanoseconds)
        startCooldown(result === 0 ? initData.timeout : result);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [cooldownSec, selectedColor, mapName, initData.timeout, startCooldown],
  );

  // ── Cleanup on unmount ────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (cooldownInterval.current) clearInterval(cooldownInterval.current);
      api.reset();
    };
  }, []);

  // ── Cooldown bar ──────────────────────────────────────────────────────────

  const cooldownFraction = Math.min(1, cooldownSec / (initData.timeout / 1e9));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Maps</Text>
        </Pressable>

        <Text style={styles.title}>{mapName}</Text>

        {/* Cooldown status */}
        <View style={styles.cooldownStatus}>
          {cooldownSec > 0 ? (
            <Text style={styles.cooldownStatusText}>
              {cooldownSec.toFixed(1)}s
            </Text>
          ) : (
            <Text style={styles.readyStatusText}>Ready ✓</Text>
          )}
        </View>

        {/* Selected colour swatch */}
        <View
          style={[
            styles.colorPreview,
            { backgroundColor: `rgb(${selectedColor[0]},${selectedColor[1]},${selectedColor[2]})` },
          ]}
        />
      </View>

      {/* ── Error banner ────────────────────────────────────────────── */}
      {error && (
        <Pressable style={styles.errorBanner} onPress={() => setError(null)}>
          <Text style={styles.errorText}>{error} (tap to dismiss)</Text>
        </Pressable>
      )}

      {/* ── Pixel canvas ────────────────────────────────────────────── */}
      <PixelCanvas
        ref={canvasRef}
        ni={initData.ni}
        nj={initData.nj}
        onTap={handleTap}
      />

      {/* ── Cooldown bar ────────────────────────────────────────────── */}
      <View style={[styles.cooldownTrack, { width: screenWidth }]}>
        {cooldownFraction > 0 && (
          <View
            style={[
              styles.cooldownFill,
              { width: screenWidth * cooldownFraction },
            ]}
          />
        )}
      </View>
      {cooldownSec > 0 && (
        <Text style={styles.cooldownLabel}>
          Wait {cooldownSec.toFixed(1)} s
        </Text>
      )}

      {/* ── Colour palette ──────────────────────────────────────────── */}
      <ColorPalette selected={selectedColor} onSelect={setSelectedColor} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f0f1a' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a4a',
  },
  backBtn: { marginRight: 12 },
  backText: { color: '#7c7cff', fontSize: 15, fontWeight: '600' },
  title: { flex: 1, color: '#e0e0ff', fontSize: 17, fontWeight: 'bold' },
  cooldownStatus: {
    marginRight: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#1a1a2e',
  },
  cooldownStatusText: {
    color: '#ff8800',
    fontSize: 13,
    fontWeight: '600',
  },
  readyStatusText: {
    color: '#44ff88',
    fontSize: 13,
    fontWeight: '600',
  },
  colorPreview: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#555577',
  },

  errorBanner: { backgroundColor: '#3a1a1a', padding: 10 },
  errorText: { color: '#ff8080', textAlign: 'center', fontSize: 13 },

  cooldownTrack: {
    height: 4,
    backgroundColor: '#1a1a2e',
  },
  cooldownFill: {
    height: 4,
    backgroundColor: '#ff8800',
  },
  cooldownLabel: {
    color: '#ff8800',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 2,
    backgroundColor: '#1a1a2e',
  },
});
