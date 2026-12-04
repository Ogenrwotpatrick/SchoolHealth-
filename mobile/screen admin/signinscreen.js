import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing } from './theme';
import { login } from './authApi';

const ROLE_ACCESS = {
  Administrator: {
    routeName: 'AdminDashboard',
    label: 'Administrator',
    permissions: ['manage:students', 'manage:staff', 'manage:inventory', 'view:reports'],
  },
  'School Nurse': {
    routeName: 'NurseDashboard',
    label: 'School Nurse',
    permissions: ['view:students', 'manage:health_actions', 'view:alerts'],
  },
  Matron: {
    routeName: 'MatronDashboard',
    label: 'Matron',
    permissions: ['view:students', 'view:stock', 'view:alerts'],
  },
  'Head Teacher': {
    routeName: 'HeadTeacherDashboard',
    label: 'Head Teacher',
    permissions: ['view:staff', 'view:summary', 'view:reports'],
  },
  'Class Teacher': {
    routeName: 'ClassTeacherDashboard',
    label: 'Class Teacher',
    permissions: ['view:class', 'view:students', 'view:attendance'],
  },
};

const normalizeRole = (value) => String(value || '').trim();

export default function SignInScreen({ navigation }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = identifier.trim().length > 0 && password.length > 0 && !loading;
  const scrollViewRef = useRef(null);
  const passwordRef = useRef(null);

const handleSignIn = async () => {
    if (!identifier.trim()) { setError('Username or email is required.'); return; }
    if (!password) { setError('Password is required.'); return; }
    if (!canSubmit) return;
    setLoading(true);
    setError('');
    try {
      const pwd = String(password || '').trim();
      const session = await login(identifier.trim(), pwd);
      const { token, role, full_name: fullName, user } = session;
      const normalizedRole = normalizeRole(role);

      if (!token || !normalizedRole) {
        setError('The server did not return a valid staff session. Please try again.');
        return;
      }

      const access = ROLE_ACCESS[normalizedRole];
      if (!access) {
        setError("Your account role isn't recognized. Please contact the school administrator.");
        return;
      }

      await AsyncStorage.multiSet([
        ['auth_token', token],
        ['auth_role', normalizedRole],
        ['auth_full_name', fullName || (user && user.fullName) || ''],
      ]);

      navigation.reset({
        index: 0,
        routes: [{
          name: access.routeName,
          params: {
            role: normalizedRole,
            full_name: fullName || (user && user.fullName) || '',
            permissions: access.permissions,
            dashboardLabel: access.label,
          },
        }],
      });
    } catch (e) {
      if (e.code === 'ACCOUNT_LOCKED') {
        setError(e.message); // includes the wait time, safe to show as-is
      } else if (e.message && e.message.startsWith('Network error:')) {
        setError('Unable to reach the school server. Check your connection and try again.');
      } else {
        setError(e.message || 'Incorrect username/email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 60}>
        <ScrollView ref={scrollViewRef} contentContainerStyle={{ flex: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
          <View style={styles.brand}>
            <View style={styles.brandBadge}>
              <Text style={styles.brandBadgeText}>SH</Text>
            </View>
            <Text style={styles.brandTitle}>ADMINISTRATION PORTAL</Text>
            <Text style={styles.brandSubtitle}>Staff & admin sign in</Text>
          </View>

          <Text style={styles.label}>Username / Email</Text>
          <TextInput
            style={styles.input}
            placeholder="admin@schoolhealth.com / school.nurse@school.ac.ug"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            value={identifier}
            onChangeText={(t) => { setIdentifier(t); if (error) setError(''); }}
          />
          <Text style={styles.passwordHint}>Use your own admin or staff email/username. Examples: admin@schoolhealth.com, school.nurse@school.ac.ug, matron@school.ac.ug</Text>

          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              ref={passwordRef}
              style={[styles.input, styles.passwordInput]}
              placeholder="Enter your password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onFocus={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
              onChangeText={(t) => { setPassword(t); if (error) setError(''); }}
              onSubmitEditing={handleSignIn}
              returnKeyType="go"
            />
            <TouchableOpacity
              style={styles.showToggle}
              onPress={() => setShowPassword((s) => !s)}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              hitSlop={10}
            >
              <MaterialCommunityIcons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
            onPress={handleSignIn}
            disabled={!canSubmit}
            activeOpacity={0.85}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Sign in</Text>}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.forgotLink}
            onPress={() => navigation.navigate('ForgotPassword', { accountType: 'staff' })}
          >
            <Text style={styles.forgotLinkText}>Forgot password?</Text>
          </TouchableOpacity>

          <TouchableOpacity style={{ marginTop: spacing(4), alignItems: 'center' }} onPress={() => {
            if (navigation.canGoBack()) navigation.goBack();
            else navigation.navigate('StudentSignIn');
          }}>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>Back to student sign in</Text>
          </TouchableOpacity>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primaryTint },
  content: { flex: 1, padding: spacing(6), justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: spacing(8) },
  brandBadge: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing(3),
  },
  brandBadgeText: { color: '#fff', fontWeight: '700', fontSize: 18 },
  brandTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  brandSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: spacing(1.5) },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, paddingHorizontal: spacing(4), paddingVertical: spacing(3.5),
    fontSize: 15, color: colors.text, marginBottom: spacing(3),
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1, marginBottom: 0 },
  showToggle: { position: 'absolute', right: spacing(4) },
  showToggleText: { color: colors.primary, fontWeight: '600', fontSize: 12 },
  passwordHint: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: spacing(2) },
  errorText: { color: colors.accent, fontSize: 13, marginTop: spacing(3), lineHeight: 18 },
  submitButton: {
    backgroundColor: colors.primary, borderRadius: 12, paddingVertical: spacing(4),
    alignItems: 'center', marginTop: spacing(5),
  },
  submitButtonDisabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  forgotLink: { marginTop: spacing(5), alignItems: 'center' },
  forgotLinkText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
});