import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="language" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ title: '', headerShadowVisible: false }} />
      <Stack.Screen name="signup" options={{ title: '', headerShadowVisible: false }} />
    </Stack>
  );
}
