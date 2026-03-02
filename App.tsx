import React, { useEffect } from 'react';
import { LogBox, View, StyleSheet } from 'react-native';

LogBox.ignoreLogs(['new NativeEventEmitter']); // Ignore log notification by message
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Provider as PaperProvider } from 'react-native-paper';
import HomeScreen from './src/screens/HomeScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SessionScreen from './src/screens/SessionScreen';
import RecordingScreen from './src/screens/RecordingScreen';
import LandingScreen from './src/screens/LandingScreen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/context/ThemeContext';
import { RecordingProvider } from './src/context/RecordingContext';
import RecordingBanner from './src/components/RecordingBanner';

const Stack = createNativeStackNavigator();

const App = () => {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <PaperProvider>
          <RecordingProvider>
            <NavigationContainer>
              <View style={styles.root}>
                <Stack.Navigator initialRouteName="Landing">
                  <Stack.Screen
                    name="Landing"
                    component={LandingScreen}
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="Home"
                    component={HomeScreen}
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="Settings"
                    component={SettingsScreen}
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="Session"
                    component={SessionScreen}
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="Recording"
                    component={RecordingScreen}
                    options={{ headerShown: false }}
                  />
                </Stack.Navigator>

                {/* Persistent banner visible across all screens */}
                <RecordingBanner />
              </View>
            </NavigationContainer>
          </RecordingProvider>
        </PaperProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
});

export default App;
