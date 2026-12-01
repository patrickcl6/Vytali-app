import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '../state/auth';
import { StoreProvider } from '../state/store';
import { colors } from '../ui/theme';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.accent, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <AuthProvider>
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="save-plan" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="report" options={{ presentation: 'modal' }} />
          </Stack>
        </ThemeProvider>
        </AuthProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
