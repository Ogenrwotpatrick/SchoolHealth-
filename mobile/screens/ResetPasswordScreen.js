import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi } from '../services/api';

export default function ResetPasswordScreen({ navigation, route }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const accountType = route.params?.accountType || 'student';
  const identifier = route.params?.identifier || route.params?.admissionNo || '';
  const otp = route.params?.otp || '';

  const validatePassword = (value) => /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(value);

  const handleReset = async () => {
    if (!newPassword || !confirmPassword) {
      setError('Both password fields are required.');
      return;
    }

    if (!validatePassword(newPassword)) {
      setError('Password must contain at least 8 characters, letters, numbers and a special character like @, !, #.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await authApi.completePasswordReset({ identifier, otp, newPassword, confirmPassword, accountType });
      Alert.alert('Password updated', 'Your password has been reset successfully.');
      navigation.reset({ index: 0, routes: [{ name: accountType === 'staff' ? 'StaffSignIn' : 'StudentSignIn' }] });
    } catch (err) {
      setError(err.message);
      Alert.alert('Reset failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>Set new password</Text>
            <Text style={styles.subtitle}>Create a stronger password to secure your account.</Text>

            <Text style={styles.label}>New password</Text>
            <View style={styles.inputContainer}>
              <TextInput
                value={newPassword}
                onChangeText={(value) => {
                  setNewPassword(value);
                  if (error) setError('');
                }}
                placeholder="Enter new password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, error ? styles.inputError : null]}
              />
              <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={10}>
                <Text style={styles.eyeText}>{showPassword ? '🙈' : '👁️'}</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Confirm password</Text>
            <View style={styles.inputContainer}>
              <TextInput
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  if (error) setError('');
                }}
                placeholder="Confirm password"
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, error ? styles.inputError : null]}
              />
              <Pressable onPress={() => setShowConfirmPassword((value) => !value)} hitSlop={10}>
                <Text style={styles.eyeText}>{showConfirmPassword ? '🙈' : '👁️'}</Text>
              </Pressable>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable style={[styles.primaryButton, isSubmitting && styles.disabledButton]} onPress={handleReset} disabled={isSubmitting}>
              <Text style={styles.primaryButtonText}>{isSubmitting ? 'Resetting…' : 'Reset password'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 24 },
  title: { fontSize: 28, fontWeight: '800', color: '#111827', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#4B5563', marginBottom: 20, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '700', color: '#1F2937', marginBottom: 8 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: '#111827',
  },
  inputError: { borderColor: '#DC2626' },
  eyeText: { color: '#0F6E56', fontWeight: '700', fontSize: 12 },
  errorText: { color: '#B91C1C', marginTop: 6, fontSize: 12, fontWeight: '600' },
  primaryButton: {
    backgroundColor: '#0F6E56',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  disabledButton: { opacity: 0.7 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
