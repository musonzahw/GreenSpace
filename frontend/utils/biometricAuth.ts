import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'supabase_session';

// Store session securely
export async function saveSession(session: string) {
  await SecureStore.setItemAsync(SESSION_KEY, session);
}

// Retrieve session from secure storage
export async function getSession(): Promise<string | null> {
  return await SecureStore.getItemAsync(SESSION_KEY);
}

// Delete session from secure storage
export async function deleteSession() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

// Prompt for biometric authentication
export async function authenticateBiometric(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  if (!hasHardware || !isEnrolled) return false;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Authenticate to login',
    fallbackLabel: 'Enter passcode',
    cancelLabel: 'Cancel',
  });
  return result.success;
}

// Utility: Check if biometric is available
export async function isBiometricAvailable(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && isEnrolled;
}
