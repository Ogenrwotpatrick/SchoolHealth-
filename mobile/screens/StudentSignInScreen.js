import React, { useRef, useState } from 'react';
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
import { MaterialCommunityIcons } from '@expo/vector-icons';
import CustomLogo from '../components/CustomLogo';
import { authApi } from '../services/api';

export default function StudentSignInScreen({ navigation }) {
  const [admissionNo, setAdmissionNo] = useState('');
  const [password, setPassword] = useState('');
  const [admissionError, setAdmissionError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const scrollViewRef = useRef(null);
  const passwordRef = useRef(null);


  const validateAdmissionNo = (value) => /^[A-Z0-9][A-Z0-9-]{2,49}$/i.test(value.trim());

  const validateForm = () => {
    const trimmedAdmission = admissionNo.trim();
    let valid = true;

    if (!trimmedAdmission) {
      setAdmissionError('Admission number is required.');
      valid = false;
    } else if (!validateAdmissionNo(trimmedAdmission)) {
      setAdmissionError('Enter a valid admission number, for example ADM-6992.');
      valid = false;
    } else {
      setAdmissionError('');
    }

    if (!password) {
      setPasswordError('Password is required.');
      valid = false;
    } else {
      setPasswordError('');
    }

    return valid;
  };

  const handleSignIn = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setIsSubmitting(true);
      const pwd = String(password || '');
      const normalizedAdmission = admissionNo.trim().replace(/\s+/g, '').toUpperCase();
      const session = await authApi.login(normalizedAdmission, pwd);
      navigation.reset({ index: 0, routes: [{ name: 'StudentDashboard', params: session }] });
    } catch (error) {
      if (error.message && error.message.startsWith('Network error:')) {
        Alert.alert(
          'School API unavailable',
          `${error.message}\n\nStart the API with npm start from the backend folder. Make sure MySQL is running and the phone and computer are on the same network.`,
          [{ text: 'OK', style: 'cancel' }],
        );
      } else {
        Alert.alert(
          'Sign in failed',
          error.message || 'Check that the admission number and password belong to an active student account.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 60}
      >
        <ScrollView ref={scrollViewRef} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.formWrapper}>
            <View style={styles.brandPanel}>
              <View>
                <CustomLogo />
              </View>
              <Text style={styles.schoolName}>ELITE SCHOOL</Text>
              <Text style={styles.portalName}>HEALTH STUDENT PORTAL</Text>
            </View>

            <Text style={styles.subtitle}>SIGN IN TO YOUR ACCOUNT</Text>

            <View style={styles.fieldWrap}>
              <Text style={styles.label}>Admission number</Text>
              <View style={styles.inputContainer}>
                <MaterialCommunityIcons name="card-account-details-outline" size={20} color="#4D6A63" style={styles.icon} />
                <TextInput
                  value={admissionNo}
                  onChangeText={(text) => {
                    setAdmissionNo(text.toUpperCase());
                    if (admissionError) setAdmissionError('');
                  }}
                  placeholder="ADM-6992"
                  placeholderTextColor="#8F9A97"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  inputMode="text"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  style={[styles.input, admissionError ? styles.inputError : null]}
                />
              </View>
              {admissionError ? <Text style={styles.errorText}>{admissionError}</Text> : null}
            </View>

            <View style={styles.fieldWrap}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputContainer}>
                <MaterialCommunityIcons name="lock-outline" size={20} color="#4D6A63" style={styles.icon} />
                <TextInput
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor="#8F9A97"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={handleSignIn}
                  ref={passwordRef}
                  onFocus={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
                  style={[styles.input, passwordError ? styles.inputError : null]}
                />
                <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={10}>
                  <MaterialCommunityIcons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#4D6A63" />
                </Pressable>
              </View>
              {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
            </View>

            <Pressable style={[styles.primaryButton, isSubmitting && styles.disabledButton]} onPress={handleSignIn} disabled={isSubmitting}>
              <Text style={styles.primaryButtonText}>{isSubmitting ? 'Signing in…' : 'Sign In'}</Text>
            </Pressable>

            <Pressable style={styles.forgotButton} onPress={() => navigation.navigate('ForgotPassword')}>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>
          </View>

          <Text style={styles.footerText}>© {currentYear} ELITE SCHOOL. All rights reserved.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F7F6',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  formWrapper: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  brandPanel: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    paddingVertical: 4,
  },
  schoolName: {
    color: '#0F172A',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 10,
    letterSpacing: 1,
    textAlign: 'center',
  },
  portalName: {
    color: '#0F766E',
    fontSize: 15,
    letterSpacing: 1.6,
    marginTop: 4,
    textTransform: 'uppercase',
    textAlign: 'center',
    fontWeight: '800',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#111111',
    marginBottom: 6,
    display: 'none',
  },
  subtitle: {
    fontSize: 12,
    color: '#5E6765',
    marginBottom: 22,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  socialRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  socialButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E7E9E8',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    height: 48,
    justifyContent: 'center',
    marginHorizontal: 4,
  },
  socialButtonText: {
    color: '#1F2A2A',
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
  divider: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 18,
  },
  dividerLine: {
    backgroundColor: '#D6DBDA',
    flex: 1,
    height: 1,
  },
  dividerText: {
    color: '#6F7A78',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginHorizontal: 10,
    textTransform: 'uppercase',
  },
  fieldWrap: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E2927',
    marginBottom: 8,
  },
  inputContainer: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#D4D9D7',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    height: 54,
    paddingHorizontal: 12,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    color: '#111111',
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  inputError: {
    color: '#B91C1C',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
    marginLeft: 2,
  },
  forgotButton: {
    alignSelf: 'center',
    marginBottom: 18,
    marginTop: 12,
  },
  forgotText: {
    color: '#0F6E56',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#0F6E56',
    borderRadius: 10,
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footerText: {
    alignSelf: 'center',
    color: '#6B7280',
    fontSize: 12,
    marginTop: 16,
    marginBottom: 8,
  },
  disabledButton: { opacity: 0.65 },
  signupRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  signupPrompt: {
    color: '#5E6765',
    fontSize: 15,
  },
  signupLink: {
    color: '#0F6E56',
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 6,
  },
});






