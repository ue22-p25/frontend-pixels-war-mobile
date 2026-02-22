import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { api } from '../api';
import type { MapData, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'MapList'>;

export function MapListScreen({ navigation }: Props) {
  const [maps, setMaps] = useState<MapData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMaps(await api.fetchMaps());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const join = useCallback(
    async (map: MapData) => {
      setLoading(true);
      setError(null);
      try {
        const initData = await api.initMap(map.name);
        navigation.navigate('Canvas', { mapName: map.name, initData });
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [navigation],
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#7c7cff" />
        <Text style={styles.loadingText}>Connecting…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={load}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      )}

      <FlatList
        data={maps}
        keyExtractor={(m) => m.name}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No maps available</Text>
        }
        renderItem={({ item: map }) => (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            onPress={() => join(map)}
          >
            <Text style={styles.mapName}>{map.name}</Text>
            <View style={styles.meta}>
              <Text style={styles.metaText}>
                {map.ni} × {map.nj} pixels
              </Text>
              <Text style={styles.metaText}>
                {(map.timeout / 1e9).toFixed(0)}s cooldown
              </Text>
            </View>
          </Pressable>
        )}
      />

      <Pressable style={styles.refreshBtn} onPress={load}>
        <Text style={styles.refreshText}>↻ Refresh</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: '#a0a0cc', fontSize: 16 },

  errorBanner: {
    backgroundColor: '#3a1a1a',
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: { color: '#ff8080', flex: 1, marginRight: 8 },
  retryText: { color: '#7c7cff', fontWeight: 'bold' },

  list: { padding: 16, gap: 12 },
  emptyText: { color: '#666', textAlign: 'center', marginTop: 48 },

  card: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2a2a4a',
  },
  cardPressed: { opacity: 0.7 },
  mapName: { color: '#e0e0ff', fontSize: 18, fontWeight: 'bold', marginBottom: 6 },
  meta: { flexDirection: 'row', gap: 16 },
  metaText: { color: '#7070aa', fontSize: 13 },

  refreshBtn: { alignItems: 'center', padding: 16 },
  refreshText: { color: '#7c7cff', fontSize: 15 },
});
