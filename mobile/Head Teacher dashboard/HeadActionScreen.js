import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { headApi } from '../services/api';
import { COLORS, RADIUS } from '../theme/theme';
import ScreenHeader from '../screens/Screenheader';

const ACTION_MAP = {
  HeadLearnerLookup: 'lookup',
  HeadReports: 'report',
  HeadCoverage: 'coverage',
  HeadMedicineStock: 'medicine_stock',
  HeadReferrals: 'referral',
  HeadNotificationTracking: 'notification_tracking',
  HeadContactCompliance: 'contact_check',
  HeadStaffActivity: 'staff_activity',
};

const actionTitleMap = {
  lookup: 'Learner Lookup',
  report: 'Reports',
  coverage: 'Coverage Review',
  medicine_stock: 'Medicine Stock',
  referral: 'Referrals',
  notification_tracking: 'Notifications',
  contact_check: 'Contact Compliance',
  staff_activity: 'Staff Activity',
};

const emptyForm = {
  studentName: '',
  recordType: '',
  subject: '',
  notes: '',
  medicineName: '',
  quantity: '10',
  reorderLevel: '5',
  referredTo: 'School clinic',
  contactName: '',
  relationship: 'Guardian',
  phoneNumber: '',
  staffName: '',
};

export default function HeadActionScreen({ navigation, route }) {
  const actionKey = ACTION_MAP[route?.name] || 'lookup';
  const actionTitle = actionTitleMap[actionKey] || 'Head action';
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStudents = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const token = await AsyncStorage.getItem('auth_token');
      const apiHost = await AsyncStorage.getItem('apiHost');
      const response = await fetch(`${apiHost || 'http://10.0.2.2:8084'}/nurse/students`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to load learners');
      const json = await response.json();
      setStudents(json?.students || []);
    } catch (_error) {
      setStudents([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStudents(false);
  }, []);

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const handleSave = async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      if (!token) {
        Alert.alert('Session expired', 'Please sign in again.');
        return;
      }

      const payload = {
        action: actionKey,
        studentId: selectedStudentId || undefined,
        studentName: form.studentName || undefined,
        subject: form.subject,
        message: form.notes,
        details: form.notes,
        medicineName: form.medicineName,
        quantity: Number(form.quantity || 0),
        reorderLevel: Number(form.reorderLevel || 5),
        referredTo: form.referredTo,
        reason: form.notes,
        contactName: form.contactName,
        relationship: form.relationship,
        phoneNumber: form.phoneNumber,
        staffName: form.staffName,
        recordType: form.recordType,
      };

      if (['lookup', 'report', 'coverage', 'notification_tracking', 'contact_check', 'staff_activity'].includes(actionKey)) {
        if (!payload.studentId && !payload.studentName && actionKey !== 'staff_activity') {
          Alert.alert('Learner required', 'Select a learner or type a learner name before saving.');
          return;
        }
      }

      setSaving(true);
      const response = await headApi.saveAction(token, payload);
      Alert.alert('Saved', response?.message || 'Action saved successfully.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Save failed', error?.message || 'Unable to save this action.');
    } finally {
      setSaving(false);
    }
  };

  const renderStudentPicker = () => (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionLabel}>Learner</Text>
      {loading ? <ActivityIndicator color={COLORS.primary} style={{ marginBottom: 6 }} /> : null}
      {students.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.studentList}>
          {students.map((student) => (
            <TouchableOpacity
              key={student.student_id}
              style={[styles.studentPill, selectedStudentId === String(student.student_id) && styles.studentPillActive]}
              onPress={() => {
                setSelectedStudentId(String(student.student_id));
                updateField('studentName', student.full_name || '');
              }}
            >
              <Text style={[styles.studentPillText, selectedStudentId === String(student.student_id) && styles.studentPillTextActive]}>{student.full_name}</Text>
              <Text style={[styles.studentMeta, selectedStudentId === String(student.student_id) && styles.studentMetaActive]}>{student.admission_no || 'Student'}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}

      <TextInput
        style={styles.input}
        value={form.studentName}
        onChangeText={(value) => {
          updateField('studentName', value);
          if (!value) setSelectedStudentId('');
        }}
        placeholder="Type learner name or admission no"
        placeholderTextColor="#8A9A95"
      />
    </View>
  );

  const renderFields = () => {
    switch (actionKey) {
      case 'lookup':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Lookup notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.notes} onChangeText={(value) => updateField('notes', value)} multiline textAlignVertical="top" placeholder="Academic, health or behavior notes" />
            </View>
          </>
        );
      case 'report':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Report type</Text>
              <TextInput style={styles.input} value={form.recordType} onChangeText={(value) => updateField('recordType', value)} placeholder="e.g. school health report" />
              <Text style={styles.sectionLabel}>Report details</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.notes} onChangeText={(value) => updateField('notes', value)} multiline textAlignVertical="top" />
            </View>
          </>
        );
      case 'coverage':
        return (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>Coverage category</Text>
            <TextInput style={styles.input} value={form.recordType} onChangeText={(value) => updateField('recordType', value)} placeholder="e.g. immunisation, screening" />
            <Text style={styles.sectionLabel}>Coverage notes</Text>
            <TextInput style={[styles.input, styles.textArea]} value={form.notes} onChangeText={(value) => updateField('notes', value)} multiline textAlignVertical="top" />
          </View>
        );
      case 'medicine_stock':
        return (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>Medicine name</Text>
            <TextInput style={styles.input} value={form.medicineName} onChangeText={(value) => updateField('medicineName', value)} />
            <Text style={styles.sectionLabel}>Quantity</Text>
            <TextInput style={styles.input} value={form.quantity} onChangeText={(value) => updateField('quantity', value.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
            <Text style={styles.sectionLabel}>Reorder level</Text>
            <TextInput style={styles.input} value={form.reorderLevel} onChangeText={(value) => updateField('reorderLevel', value.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
          </View>
        );
      case 'referral':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Referral destination</Text>
              <TextInput style={styles.input} value={form.referredTo} onChangeText={(value) => updateField('referredTo', value)} />
              <Text style={styles.sectionLabel}>Reason / notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.notes} onChangeText={(value) => updateField('notes', value)} multiline textAlignVertical="top" />
            </View>
          </>
        );
      case 'notification_tracking':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Subject</Text>
              <TextInput style={styles.input} value={form.subject} onChangeText={(value) => updateField('subject', value)} />
              <Text style={styles.sectionLabel}>Message</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.notes} onChangeText={(value) => updateField('notes', value)} multiline textAlignVertical="top" />
            </View>
          </>
        );
      case 'contact_check':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Contact name</Text>
              <TextInput style={styles.input} value={form.contactName} onChangeText={(value) => updateField('contactName', value)} />
              <Text style={styles.sectionLabel}>Relationship</Text>
              <TextInput style={styles.input} value={form.relationship} onChangeText={(value) => updateField('relationship', value)} />
              <Text style={styles.sectionLabel}>Phone number</Text>
              <TextInput style={styles.input} value={form.phoneNumber} onChangeText={(value) => updateField('phoneNumber', value)} keyboardType="phone-pad" />
            </View>
          </>
        );
      case 'staff_activity':
        return (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>Staff member</Text>
            <TextInput style={styles.input} value={form.staffName} onChangeText={(value) => updateField('staffName', value)} placeholder="Name of staff member" />
            <Text style={styles.sectionLabel}>Activity note</Text>
            <TextInput style={[styles.input, styles.textArea]} value={form.notes} onChangeText={(value) => updateField('notes', value)} multiline textAlignVertical="top" />
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title={actionTitle} subtitle="Save to school health database" navigation={navigation} fallbackRoute="HeadTeacherDashboard" />
      <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadStudents(true)} colors={['#0F6E56']} tintColor="#0F6E56" />}
        >
          {renderFields()}
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
            <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save action'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 180 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS,
    borderWidth: 1,
    borderColor: '#DCE7E3',
    padding: 14,
    marginBottom: 14,
  },
  sectionLabel: { fontSize: 12.5, fontWeight: '700', color: '#1F2937', marginBottom: 8 },
  input: {
    backgroundColor: '#F7FAF9',
    borderWidth: 1,
    borderColor: '#D7E3DE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 14,
    minHeight: 48,
    color: '#0F172A',
    fontSize: 16,
    marginBottom: 10,
  },
  textArea: { minHeight: 90, paddingTop: 12 },
  studentList: { paddingVertical: 4, gap: 8 },
  studentPill: {
    backgroundColor: '#F1F7F5',
    borderWidth: 1,
    borderColor: '#D6E7E0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  studentPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  studentPillText: { fontSize: 12.2, fontWeight: '700', color: '#0F172A' },
  studentPillTextActive: { color: '#FFFFFF' },
  studentMeta: { fontSize: 10.5, color: '#53615D', marginTop: 2 },
  studentMetaActive: { color: '#E0F2E8' },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  keyboardAvoidingView: { flex: 1 },
  keyboardScreen: { flex: 1 },
});
