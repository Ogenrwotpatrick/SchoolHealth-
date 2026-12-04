import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { studentApi } from '../services/api';

const sections = [
  { key: 'healthProfile', title: 'Health Profile', subtitle: 'Blood group, measurements and insurance', icon: 'account-heart-outline' },
  { key: 'allergies', title: 'Allergies & Conditions', subtitle: 'Recorded allergies and care instructions', icon: 'flower-pollen-outline' },
  { key: 'immunisations', title: 'Immunisations', subtitle: 'Vaccine history and due dates', icon: 'needle' },
  { key: 'clinicVisits', title: 'Clinic Visit History', subtitle: 'Sick-bay visits and outcomes', icon: 'hospital-box-outline' },
  { key: 'referrals', title: 'Referrals', subtitle: 'Hospital referrals and follow-up', icon: 'ambulance' },
  { key: 'examinations', title: 'Medical Examinations', subtitle: 'Screening, dental, eye and hearing', icon: 'stethoscope' },
  { key: 'notifications', title: 'Parent Notifications', subtitle: 'Updates sent to your guardian', icon: 'bell-outline' },
  { key: 'emergencyContacts', title: 'Emergency Contacts', subtitle: 'People to call in an emergency', icon: 'phone-alert-outline' },
];

export default function StudentDashboardScreen({ navigation, route }) {
  const session = route.params || {};
  const student = session.student || {};
  const token = session.token || '';
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const firstName = (student.fullName || student.firstName || 'Student').split(' ')[0];

  useFocusEffect(useCallback(() => {
    if (!token) return;
    let cancelled = false;

    const loadDashboard = async (showError = true, isPullRefresh = false) => {
      try {
        if (showError) setLoading(true);
        if (isPullRefresh) setRefreshing(true);
        const result = await studentApi.dashboard(token);
        if (!cancelled) setDashboardData(result);
      } catch (error) {
        if (!cancelled && showError) Alert.alert('Connection issue', error.message);
      } finally {
        if (!cancelled) {
          if (showError) setLoading(false);
          if (isPullRefresh) setRefreshing(false);
        }
      }
    };

    loadDashboard();
    const refreshTimer = setInterval(() => loadDashboard(false), 30000);
    return () => {
      cancelled = true;
      clearInterval(refreshTimer);
    };
  }, [token]));

  function signOut() {
    Alert.alert('Sign out', 'Do you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => navigation.getParent()?.reset({ index: 0, routes: [{ name: 'StudentSignIn' }] }) },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
          if (!token || refreshing) return;
          setRefreshing(true);
          studentApi.dashboard(token)
            .then(setDashboardData)
            .catch((error) => Alert.alert('Refresh failed', error.message))
            .finally(() => setRefreshing(false));
        }} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hi, {firstName}</Text>
            <Text style={styles.registration}>{student.admissionNo || student.registrationNo || 'Student account'}</Text>
          </View>
          <Pressable style={styles.logout} onPress={signOut}>
            <MaterialCommunityIcons name="logout" size={20} color="#176B55" />
          </Pressable>
        </View>

        <View style={styles.notice}>
          <MaterialCommunityIcons name="shield-check-outline" size={20} color="#176B55" />
          <Text style={styles.noticeText}>
            {loading ? 'Loading your health record...' : 'Your school health record is available below.'}
          </Text>
        </View>

        <Text style={styles.label}>MY HEALTH RECORD</Text>
        <View style={styles.grid}>
          {sections.map((section) => (
            <Pressable
              key={section.key}
              style={styles.tile}
              onPress={() => navigation.navigate('DashboardSection', {
                title: section.title,
                subtitle: section.subtitle,
                icon: section.icon,
                type: section.key,
                data: dashboardData?.[section.key] || [],
                token,
              })}
            >
              <View style={styles.iconBox}>
                <MaterialCommunityIcons name={section.icon} size={22} color="#176B55" />
              </View>
              <Text style={styles.tileTitle}>{section.title}</Text>
              <Text style={styles.tileText}>{section.subtitle}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.footerText}>© {new Date().getFullYear()} Elite School. All rights reserved.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  content: { padding: 20, paddingBottom: 42 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  greeting: { color: '#172321', fontSize: 24, fontWeight: '700' },
  registration: { color: '#64736F', fontSize: 13, marginTop: 3 },
  logout: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#D6DEDA' },
  notice: { flexDirection: 'row', gap: 10, padding: 14, backgroundColor: '#E4F3EC', borderRadius: 12, marginBottom: 24 },
  noticeText: { flex: 1, color: '#245445', fontSize: 13, lineHeight: 19 },
  label: { color: '#65736F', fontWeight: '700', fontSize: 12, letterSpacing: 0.7, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tile: { width: '48%', minHeight: 148, padding: 14, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#DCE3DF', borderRadius: 14 },
  iconBox: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#E4F3EC' },
  tileTitle: { color: '#1D2926', fontSize: 14, fontWeight: '700', marginTop: 14 },
  tileText: { color: '#66736F', fontSize: 11.5, lineHeight: 16, marginTop: 4 },
  footerText: { color: '#66736F', fontSize: 12, textAlign: 'center', marginTop: 24, paddingBottom: 8 },
});
