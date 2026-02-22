import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';

import { MapListScreen } from './src/screens/MapListScreen';
import { CanvasScreen } from './src/screens/CanvasScreen';
import type { RootStackParamList } from './src/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    // GestureHandlerRootView must wrap everything for react-native-gesture-handler to work
    <GestureHandlerRootView style={styles.root}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="MapList"
          screenOptions={{
            headerStyle: { backgroundColor: '#0f0f1a' },
            headerTintColor: '#e0e0ff',
            headerTitleStyle: { fontWeight: 'bold' },
            contentStyle: { backgroundColor: '#0f0f1a' },
          }}
        >
          <Stack.Screen
            name="MapList"
            component={MapListScreen}
            options={{ title: 'Pixels War' }}
          />
          <Stack.Screen
            name="Canvas"
            component={CanvasScreen}
            // Title is set dynamically inside the screen
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
