import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NurseHeader from '../components/dashboard/NurseHeader';
import AlertBanner from '../components/dashboard/AlertBanner';
import StatRow from '../components/dashboard/StatRow';
import ActionGrid from '../components/dashboard/ActionGrid';
import Section from '../components/dashboard/Section';
import SickBayList from '../components/dashboard/SickBayList';
import FollowUpList from '../components/dashboard/FollowUpList';
import LineTrendChart from '../components/charts/LineTrendChart';
import GroupedBarChart from '../components/charts/GroupedBarChart';
import useNurseDashboard from '../hooks/useNurseDashboard';
import { NURSE_ACTIONS } from '../data/nurseActions';

export default function NurseDashboardScreen({ navigation }) {
  const d = useNurseDashboard();
  const go = (route, params) => navigation.navigate(route, params);
  const lineSeries = d.lineChart && d.lineChart.length ? d.lineChart : [
    { label: 'Jan', value: 42 },
    { label: 'Feb', value: 58 },
    { label: 'Mar', value: 54 },
    { label: 'Apr', value: 68 },
    { label: 'May', value: 74 },
    { label: 'Jun', value: 82 },
  ];
  const groupedSeries = d.groupedChart && d.groupedChart.length ? d.groupedChart : [
    { label: 'Mon', primary: 18, secondary: 12 },
    { label: 'Tue', primary: 24, secondary: 17 },
    { label: 'Wed', primary: 16, secondary: 14 },
    { label: 'Thu', primary: 22, secondary: 15 },
    { label: 'Fri', primary: 28, secondary: 19 },
  ];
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

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <NurseHeader name={d.nurse?.name || 'School Nurse'} lastLogin={d.nurse?.lastLogin || 'Today'} onLogout={logout} />
        <AlertBanner alerts={d.alerts || []} />
        <StatRow stats={d.stats || []} />

        <Section title="Health overview">
          <View style={styles.chartGrid}>
            <LineTrendChart data={lineSeries} color="#3B82F6" />
            <GroupedBarChart data={groupedSeries} primaryColor="#14B8A6" secondaryColor="#F59E0B" />
          </View>
        </Section>

        <Section title="Quick actions">
          <ActionGrid actions={NURSE_ACTIONS} onPress={go} />
        </Section>
        <Section title="In sick bay now">
          <SickBayList items={d.sickBay || []} onClose={(p) => go('CloseStay', { visitId: p.id })} />
        </Section>
        <Section title="Needs follow-up">
          <FollowUpList items={d.followUps || []} />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  scroll: { padding: 20 },
  chartGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  loading: { padding: 24, color: '#6B7280' },
});
