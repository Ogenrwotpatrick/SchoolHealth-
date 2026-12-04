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

export default function VerifyOtpScreen({ navigation, route }) {
  const [otp, setOtp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const accountType = route.params?.accountType || 'student';
  const identifier = route.params?.identifier || route.params?.admissionNo || '';
  const maskedContact = route.params?.maskedContact || (accountType === 'staff' ? 'your email address' : 'your registered mobile number');

  const handleVerify = async () => {
    if (!otp.trim()) {
      setError('Enter the 6-digit code.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await authApi.verifyPasswordReset(identifier, otp.trim(), accountType);
      navigation.navigate('ResetPassword', {
        accountType,
        identifier,
        otp: otp.trim(),
      });
    } catch (err) {
      Alert.alert('Verification failed', err.message);
      setError(err.message);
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
            <Text style={styles.title}>Verify code</Text>
            <Text style={styles.subtitle}>
              A six-digit verification code was sent by {accountType === 'staff' ? 'email' : 'SMS'} to {maskedContact || (accountType === 'staff' ? 'your email address' : 'your registered mobile number')}.
            </Text>

            <Text style={styles.label}>Enter 6-digit code</Text>
            <TextInput
              value={otp}
              onChangeText={(value) => {
                setOtp(value.replace(/\D/g, '').slice(0, 6));
                if (error) setError('');
              }}
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              style={[styles.input, error ? styles.inputError : null]}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable style={[styles.primaryButton, isSubmitting && styles.disabledButton]} onPress={handleVerify} disabled={isSubmitting}>
              <Text style={styles.primaryButtonText}>{isSubmitting ? 'Verifying…' : 'Verify code'}</Text>
            </Pressable>

            <Pressable style={styles.secondaryButton} onPress={() => {
              if (navigation.canGoBack()) navigation.goBack();
              else navigation.navigate('ForgotPassword', { accountType });
            }}>
              <Text style={styles.secondaryButtonText}>Back</Text>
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
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 18,
    letterSpacing: 4,
    color: '#111827',
    textAlign: 'center',
  },
  inputError: { borderColor: '#DC2626' },
  errorText: { color: '#B91C1C', marginTop: 8, fontSize: 12, fontWeight: '600' },
  primaryButton: {
    backgroundColor: '#0F6E56',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  disabledButton: { opacity: 0.7 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  secondaryButton: { alignItems: 'center', marginTop: 16 },
  secondaryButtonText: { color: '#0F6E56', fontWeight: '700', fontSize: 14 },
});
