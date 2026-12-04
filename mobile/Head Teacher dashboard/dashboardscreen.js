import React from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import AlertBanner from '../components/dashboard/AlertBanner';
import StatRow from '../components/dashboard/StatRow';
import ActionGrid from '../components/dashboard/ActionGrid';
import Section from '../components/dashboard/Section';
import TermCompare from '../components/dashboard/TermCompare';
import CoverageBars from '../components/dashboard/CoverageBars';
import ReferralList from '../components/dashboard/ReferralList';
import NotificationTracker from '../components/dashboard/NotificationTracker';
import StaffActivityList from '../components/dashboard/StaffActivityList';
import HorizontalBars from '../components/charts/HorizontalBars';
import useHeadDashboard from '../hooks/useHeadDashboard';
import { HEAD_ACTIONS } from '../data/headActions';

export default function HeadTeacherDashboardScreen({ navigation }) {
  const d = useHeadDashboard();
  const go = (route) => navigation.navigate(route);
  const logout = () => {
    Alert.alert('Sign out', 'Do you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(['auth_token', 'auth_role', 'auth_full_name', 'selected_student_id', 'selected_student_name']);
          navigation.reset({ index: 0, routes: [{ name: 'StaffSignIn' }] });
        },
      },
    ]);
  };

  if (!d) return <SafeAreaView style={styles.screen}><Text style={styles.loading}>Loading…</Text></SafeAreaView>;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <DashboardHeader name={d.head.name} role="Head Teacher" lastLogin={d.head.lastLogin} onLogout={logout} />
        <AlertBanner alerts={d.alerts} />
        <StatRow stats={d.today} />
        <StatRow stats={d.cases} />
        <Section title="Quick access">
          <ActionGrid actions={HEAD_ACTIONS} onPress={go} />
        </Section>
        <Section title="Term comparison"><TermCompare {...d.term} /></Section>
        <Section title="Outbreak watch (cases this week)"><HorizontalBars data={d.outbreak} color="#B91C1C" /></Section>
        <Section title="Immunisation coverage"><CoverageBars data={d.immunisation} /></Section>
        <Section title="Screening coverage"><CoverageBars data={d.screening} /></Section>
        <Section title="Open referrals"><ReferralList items={d.referrals} /></Section>
        <Section title="Parent notifications"><NotificationTracker {...d.notifications} /></Section>
        <Section title="Staff activity today"><StaffActivityList items={d.staffActivity} /></Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  scroll: { padding: 20 },
  loading: { padding: 24, color: '#6B7280' },
});