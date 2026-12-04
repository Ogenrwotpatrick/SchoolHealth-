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

export default function ForgotPasswordScreen({ navigation, route }) {
  const accountType = route?.params?.accountType || 'student';
  const [identifier, setIdentifier] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    const trimmedIdentifier = identifier.trim();

    if (!trimmedIdentifier) {
      setError(accountType === 'staff' ? 'Email is required.' : 'Admission number is required.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      const normalizedIdentifier = accountType === 'staff' ? trimmedIdentifier.toLowerCase() : trimmedIdentifier.toUpperCase();
      const response = await authApi.requestPasswordReset(normalizedIdentifier, accountType);

      Alert.alert(
        accountType === 'staff' ? 'Verification code sent' : 'SMS verification code sent',
        accountType === 'staff'
          ? 'A 6-digit code was sent by email.'
          : `A 6-digit SMS code was sent to ${response?.maskedContact || 'your registered mobile number'}.`,
      );

      navigation.navigate('VerifyOtp', {
        accountType,
        identifier: normalizedIdentifier,
        maskedContact: response?.maskedContact || (accountType === 'staff' ? 'your email' : 'your registered mobile number'),
      });
    } catch (err) {
      const message = accountType === 'staff'
        ? (err?.message || 'We could not start staff password recovery.')
        : (err?.message || 'No mobile recovery number was found or SMS could not be sent.');
      Alert.alert('Recovery failed', message);
      setError(message);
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
            <Text style={styles.title}>Forgot password</Text>
            <Text style={styles.subtitle}>
              {accountType === 'staff'
                ? 'Enter your work email address and we will send a 6-digit code to reset your staff or admin password.'
                : 'Enter your admission number. We will send a 6-digit reset code by SMS to your registered student or guardian mobile number.'}
            </Text>

            <Text style={styles.label}>{accountType === 'staff' ? 'Email address' : 'Admission number'}</Text>
            <TextInput
              value={identifier}
              onChangeText={(value) => {
                setIdentifier(accountType === 'staff' ? value : value.toUpperCase());
                if (error) setError('');
              }}
              placeholder={accountType === 'staff' ? 'name@schoolhealth.com' : 'ADM-6992'}
              autoCapitalize={accountType === 'staff' ? 'none' : 'characters'}
              autoCorrect={false}
              keyboardType={accountType === 'staff' ? 'email-address' : 'default'}
              style={[styles.input, error ? styles.inputError : null]}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Pressable style={[styles.primaryButton, isSubmitting && styles.disabledButton]} onPress={handleSubmit} disabled={isSubmitting}>
              <Text style={styles.primaryButtonText}>{isSubmitting ? 'Sending code…' : 'Send verification code'}</Text>
            </Pressable>

            <Pressable style={styles.secondaryButton} onPress={() => {
              if (navigation.canGoBack()) navigation.goBack();
              else navigation.navigate(accountType === 'staff' ? 'StaffSignIn' : 'StudentSignIn');
            }}>
              <Text style={styles.secondaryButtonText}>Back to sign in</Text>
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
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
    fontSize: 15,
    color: '#111827',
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
