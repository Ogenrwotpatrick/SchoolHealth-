import React, { useCallback } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../theme/theme';
import ClassTeacherDashboardScreen from '../class teacherdashboard/dashboardscreen';
import HeadTeacherDashboardScreen from '../Head Teacher dashboard/dashboardscreen';
import NurseDashboardScreen from './NurseDashboardScreen';
import MatronDashboardScreen from '../Matron dashboard/dashboardscreen';

const getAuthorizedDashboard = (role) => {
  if (role === 'School Nurse') return 'NurseDashboard';
  if (role === 'Matron') return 'MatronDashboard';
  if (role === 'Head Teacher') return 'HeadTeacherDashboard';
  if (role === 'Class Teacher') return 'ClassTeacherDashboard';
  return null;
};

const NURSE_ACTIONS = [
  { key: 'visit', label: 'New Visit' },
  { key: 'notify', label: 'Notify Parent' },
  { key: 'referral', label: 'Referrals' },
  { key: 'immunisation', label: 'Immunisations' },
  { key: 'medical_exam', label: 'Medical Exams' },
  { key: 'medicine_stock', label: 'Medicine Stock' },
  { key: 'emergency_contact', label: 'Emergency Contacts' },
];

export default function StaffRoleDashboardScreen({ navigation, route }) {
  const { role = 'Staff', full_name: fullName = 'School staff' } = route.params || {};
  const isNurseRole = role === 'School Nurse';
  const isMatronRole = role === 'Matron';

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const verifyAccess = async () => {
        const currentRole = String(route.params?.role || (await AsyncStorage.getItem('auth_role')) || '').trim();
        const allowedRoute = getAuthorizedDashboard(currentRole);
        const currentRouteName = route.name;

        if (!isActive) return;

        if (!currentRole) {
          navigation.reset({ index: 0, routes: [{ name: 'StaffSignIn' }] });
          return;
        }

        if (!allowedRoute || allowedRoute !== currentRouteName) {
          const fallbackRole = String((await AsyncStorage.getItem('auth_role')) || '').trim();
          const fallbackRoute = getAuthorizedDashboard(fallbackRole) || 'StaffSignIn';
          Alert.alert('Access denied', 'This dashboard is not available for your role.');
          navigation.reset({
            index: 0,
            routes: [{
              name: fallbackRoute,
              params: {
                role: fallbackRole || 'Staff',
                full_name: (await AsyncStorage.getItem('auth_full_name')) || '',
              },
            }],
          });
          return;
        }

        navigation.setParams({ role: currentRole, full_name: fullName || (await AsyncStorage.getItem('auth_full_name')) || '' });
      };

      verifyAccess();
      return () => { isActive = false; };
    }, [fullName, navigation, route.name, route.params?.role]),
  );

  const signOut = () => Alert.alert('Sign out', 'Do you want to sign out?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign out', style: 'destructive', onPress: async () => {
      await AsyncStorage.multiRemove(['auth_token', 'auth_role', 'auth_full_name', 'selected_student_id', 'selected_student_name']);
      navigation.reset({ index: 0, routes: [{ name: 'StaffSignIn' }] });
    } },
  ]);

  if (role === 'Head Teacher') {
    return <HeadTeacherDashboardScreen navigation={navigation} route={route} />;
  }

  if (role === 'Class Teacher') {
    return <ClassTeacherDashboardScreen navigation={navigation} route={route} />;
  }

  if (isNurseRole) {
    return <NurseDashboardScreen navigation={navigation} route={route} />;
  }

  if (isMatronRole) {
    return <MatronDashboardScreen navigation={navigation} route={route} />;
  }

  return <SafeAreaView style={styles.screen}><View style={styles.card}>
    <Text style={styles.brand}>School Health</Text><Text style={styles.title}>{role} dashboard</Text>
    <Text style={styles.name}>Welcome, {fullName}</Text><Text style={styles.message}>You are signed in to the staff account for this school.</Text>
    <Pressable style={styles.button} onPress={signOut}><Text style={styles.buttonText}>Sign out</Text></Pressable>
  </View></SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  card: { padding: 24, borderRadius: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, margin: 24 },
  brand: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  title: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 10 },
  name: { color: COLORS.ink, fontSize: 17, fontWeight: '600', marginTop: 18 },
  message: { color: COLORS.muted, fontSize: 14, lineHeight: 20, marginTop: 8 },
  button: { marginTop: 26, backgroundColor: COLORS.primary, borderRadius: 10, alignItems: 'center', padding: 14 },
  buttonText: { color: '#fff', fontWeight: '700' },
});
