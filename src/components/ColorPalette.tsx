import { Pressable, ScrollView, StyleSheet, View, Text, Modal } from 'react-native';
import { useState } from 'react';
import ColorPicker, { Panel1, HueSlider, Preview } from 'reanimated-color-picker';
import { runOnJS } from 'react-native-reanimated';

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
  const [showPicker, setShowPicker] = useState(false);

  const handleColorSelect = (colors: any) => {
    'worklet';
    // Colors can have various formats, we'll extract RGB values
    // The library normalizes r,g,b to 0-1 range, so we multiply by 255
    const hex = colors.hex || '#000000';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const color: RGB = [r, g, b];
    runOnJS(onSelect)(color);
  };

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {/* Custom color picker button */}
        <Pressable
          onPress={() => setShowPicker(true)}
          style={styles.pickerButton}
        >
          <View style={styles.pickerButtonContent}>
            <Text style={styles.pickerIcon}>🎨</Text>
            <Text style={styles.pickerLabel}>Custom</Text>
          </View>
        </Pressable>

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

      {/* Color picker modal */}
      <Modal
        visible={showPicker}
        animationType="slide"
        transparent
        onRequestClose={() => setShowPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerContainer}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Custom Color</Text>
              <Pressable onPress={() => setShowPicker(false)} style={styles.doneButton}>
                <Text style={styles.doneText}>Done</Text>
              </Pressable>
            </View>

            <ColorPicker
              style={styles.picker}
              value={`rgb(${selected[0]},${selected[1]},${selected[2]})`}
              onComplete={handleColorSelect}
            >
              <Preview style={styles.preview} />
              <Panel1 style={styles.panel} />
              <HueSlider style={styles.slider} />
            </ColorPicker>
          </View>
        </View>
      </Modal>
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

  pickerButton: {
    height: SWATCH,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#7c7cff',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a2e',
  },
  pickerButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pickerIcon: {
    fontSize: 16,
  },
  pickerLabel: {
    color: '#7c7cff',
    fontSize: 12,
    fontWeight: '600',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerContainer: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#2a2a4a',
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  pickerTitle: {
    color: '#e0e0ff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  doneButton: {
    backgroundColor: '#7c7cff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  doneText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },

  picker: {
    gap: 16,
  },
  preview: {
    height: 60,
    borderRadius: 8,
  },
  panel: {
    height: 200,
    borderRadius: 8,
  },
  slider: {
    height: 40,
    borderRadius: 8,
  },
});
