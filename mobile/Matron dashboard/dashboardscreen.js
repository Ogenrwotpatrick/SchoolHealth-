import React from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import AlertBanner from '../components/dashboard/AlertBanner';
import StatRow from '../components/dashboard/StatRow';
import ActionGrid from '../components/dashboard/ActionGrid';
import Section from '../components/dashboard/Section';
import SickBayList from '../components/dashboard/SickBayList';
import FollowUpList from '../components/dashboard/FollowUpList';
import MedRoundList from './Medroundlist';
import ContactIssueList from './Contactissuelist';
import LowStockList from './Lowstocklist';
import BarChart from '../components/charts/BarChart';
import useMatronDashboard from '../hooks/useMatronDashboard';
import { MATRON_ACTIONS } from '../data/matronActions';

export default function MatronDashboardScreen({ navigation }) {
  const d = useMatronDashboard();
  const go = (route, params) => navigation.navigate(route, params);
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

  if (!d) return <SafeAreaView style={styles.screen}><Text style={styles.loading}>Loading...</Text></SafeAreaView>;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <DashboardHeader name={d.matron?.name || 'Matron'} role="Matron" lastLogin={d.matron?.lastLogin || 'Today'} onLogout={logout} />
        <AlertBanner alerts={d.alerts || []} />
        <StatRow stats={d.stats || []} />
        <Section title="Quick actions"><ActionGrid actions={MATRON_ACTIONS} onPress={go} /></Section>
        <Section title="In sick bay now">
          <SickBayList items={d.sickBay || []} onClose={(p) => go('UpdateStay', { visitId: p.id })} />
        </Section>
        <Section title="Today's care list">
          <MedRoundList items={d.medRound || []} onGive={(m) => go('GiveTreatment', { studentId: m.id })} />
        </Section>
        <Section title="Contact check before travel">
          <ContactIssueList items={d.contactIssues || []} onAdd={(l) => go('ContactCheck', { studentId: l.id })} />
        </Section>
        <Section title="Follow-up"><FollowUpList items={d.followUps || []} /></Section>
        <Section title="Low stock">
          <LowStockList items={d.lowStock || []} onRequest={(m) => go('StockRequest', { medicineId: m.id })} />
        </Section>
        <Section title="Sick bay visits this week">
          <BarChart data={d.chart?.week || []} />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  scroll: { padding: 20 },
  loading: { padding: 24, color: '#6B7280' },
});