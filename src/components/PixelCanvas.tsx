/**
 * PixelCanvas — the zoomable / pannable pixel grid.
 *
 * Rendering strategy
 * ──────────────────
 * We keep a raw RGBA Uint8Array as the "pixel buffer" (4 bytes per pixel).
 * Whenever the buffer changes we create a Skia Image from it in one shot — this
 * is much faster than rendering thousands of individual rectangles.
 * Skia then uploads the image as a GPU texture and draws it at the desired size
 * with nearest-neighbour filtering so pixels are crisp, never blurry.
 *
 * Gesture handling
 * ────────────────
 * • Pinch  →  zoom  (runs on the UI thread via Reanimated — silky smooth)
 * • Pan    →  scroll (same, UI thread)
 * • Tap    →  pixel placement (runs on JS thread so it can call async API)
 *
 * The tap handler converts screen coordinates to grid coordinates using the
 * inverse of the current scale + translation transform.
 */

import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  Canvas,
  Image as SkiaImage,
  Skia,
  AlphaType,
  ColorType,
  type SkImage,
} from '@shopify/react-native-skia';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface PixelCanvasRef {
  /** Apply an array of [i, j, r, g, b] deltas to the grid. */
  applyDeltas(deltas: [number, number, number, number, number][]): void;
  /** Overwrite a single pixel optimistically (before the server confirms). */
  setPixel(i: number, j: number, r: number, g: number, b: number): void;
}

interface Props {
  ni: number; // rows
  nj: number; // columns
  onTap: (i: number, j: number) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const PixelCanvas = forwardRef<PixelCanvasRef, Props>(
  function PixelCanvas({ ni, nj, onTap }, ref) {
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();

    // Available height = screen minus top bar + bottom palette (rough estimate)
    const canvasAreaHeight = screenHeight - 120 - 100;

    // The initial scale fits the entire grid into the visible area
    const initialScale = Math.min(screenWidth / nj, canvasAreaHeight / ni) * 0.92;

    // ── Pixel buffer ────────────────────────────────────────────────────────

    // Raw RGBA bytes — mutated in-place, never copied to React state
    const buffer = useRef<Uint8Array>(new Uint8Array(ni * nj * 4).fill(255));

    // The Skia image derived from `buffer`; updating this triggers a re-render
    const [skImage, setSkImage] = useState<SkImage | null>(null);

    const rebuildImage = useCallback(() => {
      const data = Skia.Data.fromBytes(buffer.current);
      const img = Skia.Image.MakeImage(
        {
          width: nj,
          height: ni,
          colorType: ColorType.RGBA_8888,
          alphaType: AlphaType.Opaque,
        },
        data,
        nj * 4, // bytes per row
      );
      setSkImage(img);
    }, [ni, nj]);

    // Build the initial (all-white) image on mount
    useEffect(() => { rebuildImage(); }, [rebuildImage]);

    // ── Exposed API via ref ─────────────────────────────────────────────────

    useImperativeHandle(ref, () => ({
      applyDeltas(deltas) {
        const buf = buffer.current;
        for (const [row, col, r, g, b] of deltas) {
          if (row < 0 || row >= ni || col < 0 || col >= nj) continue;
          const idx = (row * nj + col) * 4;
          buf[idx]     = r;
          buf[idx + 1] = g;
          buf[idx + 2] = b;
          buf[idx + 3] = 255;
        }
        rebuildImage();
      },
      setPixel(i, j, r, g, b) {
        if (i < 0 || i >= ni || j < 0 || j >= nj) return;
        const idx = (i * nj + j) * 4;
        const buf = buffer.current;
        buf[idx]     = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = 255;
        rebuildImage();
      },
    }), [ni, nj, rebuildImage]);

    // ── Gesture state (Reanimated shared values = UI-thread safe) ───────────

    const scale     = useSharedValue(initialScale);
    const savedScale = useSharedValue(initialScale);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const savedTX    = useSharedValue(0);
    const savedTY    = useSharedValue(0);

    // ── Tap: convert screen → grid coords, then call parent ─────────────────

    const handleTap = useCallback(
      (x: number, y: number) => {
        // The canvas image (nj×ni points) is drawn inside a container of size
        // (screenWidth × canvasAreaHeight), centered, then scale + translate are
        // applied around the container center.
        //
        //  screenCoord  →  containerCoord  →  imageCoord  →  pixelCoord
        //
        //  j = (x - containerW/2 - tx) / s + nj/2
        //  i = (y - containerH/2 - ty) / s + ni/2

        const s  = scale.value;
        const tx = translateX.value;
        const ty = translateY.value;
        const cw = screenWidth;
        const ch = canvasAreaHeight;

        const pixelJ = Math.floor((x - cw / 2 - tx) / s + nj / 2);
        const pixelI = Math.floor((y - ch / 2 - ty) / s + ni / 2);

        if (pixelI >= 0 && pixelI < ni && pixelJ >= 0 && pixelJ < nj) {
          onTap(pixelI, pixelJ);
        }
      },
      [scale, translateX, translateY, screenWidth, canvasAreaHeight, ni, nj, onTap],
    );

    // ── Gestures ─────────────────────────────────────────────────────────────

    const pinch = Gesture.Pinch()
      .onBegin(() => { savedScale.value = scale.value; })
      .onUpdate((e) => {
        scale.value = Math.max(1, Math.min(80, savedScale.value * e.scale));
      });

    const pan = Gesture.Pan()
      .minDistance(8) // below this threshold the gesture won't activate,
                      // letting the tap gesture fire for small movements
      .onBegin(() => { savedTX.value = translateX.value; savedTY.value = translateY.value; })
      .onUpdate((e) => {
        translateX.value = savedTX.value + e.translationX;
        translateY.value = savedTY.value + e.translationY;
      });

    const tap = Gesture.Tap()
      .runOnJS(true) // must run on JS thread to call async onTap
      .onEnd((e) => { handleTap(e.x, e.y); });

    // Pinch + pan run together; tap is simultaneous so it can also fire
    const composed = Gesture.Simultaneous(
      Gesture.Simultaneous(pinch, pan),
      tap,
    );

    // ── Animated style: apply scale + translate ──────────────────────────────

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: scale.value },
      ],
    }));

    // ── Render ────────────────────────────────────────────────────────────────

    return (
      <GestureDetector gesture={composed}>
        <View style={[styles.container, { width: screenWidth, height: canvasAreaHeight }]}>
          <Animated.View style={[styles.imageWrapper, animatedStyle]}>
            {/* The Canvas is sized to the pixel grid's natural dimensions (1 pt = 1 pixel).
                Scaling is handled by the Animated.View transform above. */}
            <Canvas style={{ width: nj, height: ni }}>
              {skImage && (
                <SkiaImage
                  image={skImage}
                  x={0}
                  y={0}
                  width={nj}
                  height={ni}
                  // sampling prop: nearest-neighbour = crisp pixels, no blur
                  sampling={{ filter: 0 /* FilterMode.Nearest */, mipmap: 0 }}
                />
              )}
            </Canvas>
          </Animated.View>
        </View>
      </GestureDetector>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#111122',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageWrapper: {
    // The wrapper is positioned at the center of the container.
    // The Animated transform scales/translates around this point.
  },
});
