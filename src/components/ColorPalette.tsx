import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

// ── Palette definition ────────────────────────────────────────────────────────

/** Each entry is [r, g, b] in 0-255 range. */
export type RGB = [number, number, number];

export const PALETTE: RGB[] = [
  [255, 255, 255], // white
  [0,   0,   0  ], // black
  [255, 0,   0  ], // red
  [0,   200, 0  ], // green
  [0,   0,   255], // blue
  [255, 220, 0  ], // yellow
  [255, 128, 0  ], // orange
  [160, 32,  240], // purple
  [0,   220, 220], // cyan
  [255, 0,   200], // magenta
  [139, 69,  19 ], // brown
  [180, 180, 180], // silver
  [100, 100, 100], // dark gray
  [255, 182, 193], // pink
  [0,   128, 0  ], // dark green
  [0,   0,   139], // navy
  [255, 215, 0  ], // gold
  [64,  224, 208], // turquoise
];

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  selected: RGB;
  onSelect: (color: RGB) => void;
}

export function ColorPalette({ selected, onSelect }: Props) {
  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {PALETTE.map((color, i) => {
          const isSelected =
            color[0] === selected[0] &&
            color[1] === selected[1] &&
            color[2] === selected[2];
          const bg = `rgb(${color[0]},${color[1]},${color[2]})`;

          return (
            <Pressable
              key={i}
              onPress={() => onSelect(color)}
              style={[
                styles.swatch,
                { backgroundColor: bg },
                isSelected && styles.swatchSelected,
              ]}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const SWATCH = 34;

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#0f0f1a',
    borderTopWidth: 1,
    borderTopColor: '#2a2a4a',
    paddingVertical: 10,
  },
  row: {
    paddingHorizontal: 12,
    gap: 8,
    alignItems: 'center',
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: 2,
    borderColor: '#2a2a4a',
  },
  swatchSelected: {
    borderColor: '#ffffff',
    borderWidth: 3,
    width: SWATCH + 6,
    height: SWATCH + 6,
    borderRadius: (SWATCH + 6) / 2,
  },
});
