import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NurseHeader from '../components/dashboard/NurseHeader';
import AlertBanner from '../components/dashboard/AlertBanner';
import StatRow from '../components/dashboard/StatRow';
import ActionGrid from '../components/dashboard/ActionGrid';
import Section from '../components/dashboard/Section';
import SickBayList from '../components/dashboard/SickBayList';
import FollowUpList from '../components/dashboard/FollowUpList';
import BarChart from '../../reports/components/charts/BarChart';
import useNurseDashboard from '../hooks/useNurseDashboard';
import { NURSE_ACTIONS } from '../data/nurseActions';

export default function NurseDashboardScreen({ navigation }) {
  const d = useNurseDashboard();
  const go = (route, params) => navigation.navigate(route, params);
  const logout = () => navigation.reset({ index: 0, routes: [{ name: 'StaffSignIn' }] });

  if (!d) return <SafeAreaView style={styles.screen}><Text style={styles.loading}>Loading…</Text></SafeAreaView>;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <NurseHeader name={d.nurse.name} lastLogin={d.nurse.lastLogin} onLogout={logout} />
        <AlertBanner alerts={d.alerts} />
        <StatRow stats={d.stats} />
        <Section title="Quick actions">
          <ActionGrid actions={NURSE_ACTIONS} onPress={go} />
        </Section>
        <Section title="In sick bay now">
          <SickBayList items={d.sickBay} onClose={(p) => go('CloseStay', { visitId: p.id })} />
        </Section>
        <Section title="Needs follow-up">
          <FollowUpList items={d.followUps} />
        </Section>
        <Section title="Visits this week">
          <BarChart data={d.week} />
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