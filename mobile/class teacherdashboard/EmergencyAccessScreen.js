import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { teacherApi } from '../services/api';
import ContactCallList from './Contactcalllist';
import ScreenHeader from '../screens/Screenheader';

export default function EmergencyAccessScreen({ navigation, route }) {
  const studentId = route?.params?.studentId ?? null;
  const studentName = route?.params?.studentName ?? 'Learner';
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadEmergency = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);

    try {
      if (!studentId) throw new Error('A learner is required for emergency access.');
      const token = await AsyncStorage.getItem('auth_token');
      const response = await teacherApi.emergencyAccess(token || '', studentId);
      setRecord(response || null);
      setError('');
    } catch (_err) {
      setRecord(null);
      setError(_err?.message || 'Unable to open emergency details.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadEmergency(false);
  }, [studentId]);

  const contacts = useMemo(() => record?.contacts || [], [record]);
  const primaryContact = useMemo(() => {
    if (!contacts.length) return null;
    return [...contacts].sort((a, b) => Number(a.priority_order ?? 99) - Number(b.priority_order ?? 99))[0];
  }, [contacts]);

  const handleRefresh = () => loadEmergency(true);

  if (loading) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="Emergency access" navigation={navigation} fallbackRoute="ClassTeacherDashboard" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#B91C1C" />
          <Text style={styles.loadingText}>Opening emergency details…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="Emergency access" navigation={navigation} fallbackRoute="ClassTeacherDashboard" />
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.primaryButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const student = record?.student || {};
  const healthProfile = record?.healthProfile || {};
  const allergies = Array.isArray(record?.allergies) ? record.allergies : [];
  const conditions = Array.isArray(record?.conditions) ? record.conditions : [];

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="Emergency access" navigation={navigation} fallbackRoute="ClassTeacherDashboard" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#B91C1C']} tintColor="#B91C1C" />}
      >
        <View style={styles.topCard}>
          <Text style={styles.name}>{student.full_name || studentName}</Text>
          <Text style={styles.meta}>Admit no: {student.admission_no || 'N/A'} · {student.gender || 'Not specified'}</Text>
          <Text style={styles.warning}>This access is recorded for safety and follow-up.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Key medical info</Text>
          <Text style={styles.infoRow}><Text style={styles.label}>Blood group:</Text> {healthProfile.blood_group || 'Not recorded'}</Text>
          <Text style={styles.infoRow}><Text style={styles.label}>Height:</Text> {healthProfile.height_cm ? `${healthProfile.height_cm} cm` : 'Not recorded'}</Text>
          <Text style={styles.infoRow}><Text style={styles.label}>Weight:</Text> {healthProfile.weight_kg ? `${healthProfile.weight_kg} kg` : 'Not recorded'}</Text>
          <Text style={styles.infoRow}><Text style={styles.label}>BMI:</Text> {healthProfile.bmi || 'Not recorded'}</Text>
          <Text style={styles.infoRow}><Text style={styles.label}>Insurance:</Text> {healthProfile.insurance_provider || 'Not recorded'}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Allergies</Text>
          {allergies.length ? allergies.map((item, index) => (
            <View key={`${item.allergen || 'allergy'}-${index}`} style={styles.pillBlock}>
              <Text style={styles.pillTitle}>{item.allergen || 'Allergy'}</Text>
              <Text style={styles.pillText}>{item.severity ? `Severity: ${item.severity}` : 'Severe reaction possible'}</Text>
              <Text style={styles.pillText}>{item.reaction || item.notes || 'Follow the emergency action plan.'}</Text>
            </View>
          )) : <Text style={styles.emptyText}>No severe allergies recorded.</Text>}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Chronic conditions</Text>
          {conditions.length ? conditions.map((item, index) => (
            <View key={`${item.allergen || 'condition'}-${index}`} style={styles.pillBlock}>
              <Text style={styles.pillTitle}>{item.allergen || item.condition_name || 'Condition'}</Text>
              <Text style={styles.pillText}>{item.notes || item.care_instructions || 'Follow the identified care instructions.'}</Text>
            </View>
          )) : <Text style={styles.emptyText}>No active chronic conditions recorded.</Text>}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Emergency contacts</Text>
          {primaryContact ? (
            <Pressable
              style={styles.callButton}
              onPress={() => primaryContact.phone && Linking.openURL(`tel:${primaryContact.phone}`)}
            >
              <Text style={styles.callButtonText}>Call first contact · {primaryContact.full_name || primaryContact.contact_name}</Text>
            </Pressable>
          ) : null}
          {contacts.length ? <ContactCallList contacts={contacts} /> : <Text style={styles.emptyText}>No emergency contacts on file.</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
  errorText: { color: '#B91C1C', fontSize: 15, fontWeight: '700', textAlign: 'center', marginBottom: 18 },
  content: { padding: 18, paddingBottom: 36 },
  topCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: '#F1D6D6' },
  name: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
  meta: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  warning: { marginTop: 12, color: '#B91C1C', fontWeight: '700', fontSize: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#E6E9ED' },
  sectionTitle: { color: '#0F172A', fontSize: 16, fontWeight: '800', marginBottom: 8 },
  infoRow: { color: '#1E2927', fontSize: 14, lineHeight: 22 },
  label: { fontWeight: '700' },
  pillBlock: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, marginTop: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  pillTitle: { fontWeight: '800', color: '#111827', marginBottom: 4 },
  pillText: { color: '#334155', fontSize: 12, lineHeight: 18 },
  emptyText: { color: '#6B7280', fontSize: 13 },
  callButton: { backgroundColor: '#0F6E56', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 12 },
  callButtonText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '800' },
  primaryButton: { backgroundColor: '#0F6E56', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 20 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '800' },
});
