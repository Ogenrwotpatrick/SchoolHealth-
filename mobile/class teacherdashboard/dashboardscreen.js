import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import ActionGrid from '../components/dashboard/ActionGrid';
import Section from '../components/dashboard/Section';
import ClassSummary from '../components/dashboard/ClassSummary';
import RegisterList from '../components/dashboard/RegisterList';
import CareSheet from '../components/dashboard/CareSheet';
import EmergencyConfirm from '../components/dashboard/EmergencyConfirm';
import NoticeList from '../components/dashboard/NoticeList';
import ReturnStatus from '../components/dashboard/ReturnStatus';
import useTeacherDashboard from '../hooks/useTeacherDashboard';
import { TEACHER_ACTIONS } from '../data/teacherActions';

export default function ClassTeacherDashboardScreen({ navigation }) {
  const { data: d, loading, refreshing, refresh } = useTeacherDashboard();
  const [care, setCare] = useState(null);
  const [sos, setSos] = useState(null);

  useFocusEffect(useCallback(() => {
    refresh();
  }, [refresh]));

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

  const go = (route, params) => {
    if (route === 'ClassRegister') {
      const learners = d?.learners || [];
      const flaggedCount = learners.filter((learner) => learner.flag).length;
      Alert.alert('My Class Register', `${learners.length} learners · ${flaggedCount} health flags. Use the learner rows below for care steps, sick-bay requests, or emergency access.`);
      return;
    }
    if (route === 'CareInstructions') {
      const flagged = (d?.learners || []).find((learner) => learner.flag);
      if (flagged) setCare(flagged);
      else Alert.alert('No care flags', 'No severe allergy or active chronic condition is currently flagged in your class.');
      return;
    }
    if (route === 'LearnerStatus') {
      const returns = d?.returns || [];
      if (!returns.length) {
        Alert.alert('Learner status', 'Nobody from your class is currently recorded at the clinic.');
      } else {
        Alert.alert('Learner status', returns.map((item) => `${item.name}: ${item.outcome || 'Pending'}`).join('\n'));
      }
      return;
    }
    if (route === 'EmergencyPicker') {
      const flagged = (d?.learners || []).filter((learner) => learner.flag);
      const learner = flagged[0] || (d?.learners || [])[0];
      if (!learner) {
        Alert.alert('No learner', 'No learner is available in this class.');
        return;
      }
      setSos(learner);
      return;
    }
    navigation.navigate(route, params);
  };

  const openEmergency = (l) => { setSos(null); navigation.navigate('EmergencyAccess', { studentId: l.id, studentName: l.name }); };

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (care) { setCare(null); return true; }
        if (sos) { setSos(null); return true; }
        return false;
      };

      const subscription = navigation.addListener('beforeRemove', (e) => {
        if (onBackPress()) {
          e.preventDefault();
        }
      });

      return () => {
        subscription();
      };
    }, [care, navigation, sos]),
  );

  if (loading && !d) return <SafeAreaView style={styles.screen}><Text style={styles.loading}>Loading…</Text></SafeAreaView>;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={['#0F6E56']} tintColor="#0F6E56" />}
      >
        <DashboardHeader name={d.teacher?.name || 'Class Teacher'} role="Class Teacher" lastLogin={d.teacher?.lastLogin || 'Today'} onLogout={logout} />
        <ClassSummary className={d.teacher?.className || 'Class'} total={d.learners?.length || 0} flagged={d.learners?.filter((l) => Boolean(l.flag)).length || 0} />
        <Section title="Quick actions">
          <ActionGrid actions={TEACHER_ACTIONS} onPress={go} />
        </Section>
        <Section title="Class register">
          <RegisterList
            learners={d.learners || []}
            onCare={setCare}
            onSickBay={(l) => go('SickBayRequest', { studentId: l.id })}
            onEmergency={setSos}
          />
        </Section>
        <Section title="At the clinic"><ReturnStatus items={d.returns || []} /></Section>
        <Section title="Class notices"><NoticeList items={d.notices || []} /></Section>
      </ScrollView>
      <CareSheet learner={care} onClose={() => setCare(null)} />
      <EmergencyConfirm learner={sos} onCancel={() => setSos(null)} onConfirm={openEmergency} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  scroll: { padding: 20, paddingBottom: 48 },
  loading: { padding: 24, color: '#6B7280' },
});