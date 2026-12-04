import React, { useEffect, useMemo, useState } from 'react';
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
import { matronApi, nurseApi } from '../services/api';
import { COLORS, RADIUS } from '../theme/theme';
import ScreenHeader from './Screenheader';

const MATRON_ACTION_MAP = {
  GiveTreatment: 'give_treatment',
  FirstAid: 'first_aid',
  FindLearner: 'find_learner',
  ContactCheck: 'contact_check',
  FollowUps: 'follow_up',
  StockRequest: 'stock_request',
  BoarderHistory: 'boarder_history',
  UpdateStay: 'update_stay',
};

const ACTION_MAP = {
  NewVisit: 'visit',
  NotifyParent: 'notify',
  Referrals: 'referral',
  Immunisations: 'immunisation',
  MedicalExams: 'medical_exam',
  MedicineStock: 'medicine_stock',
  EmergencyContacts: 'emergency_contact',
  CloseStay: 'close_stay',
  ...MATRON_ACTION_MAP,
};

const actionTitleMap = {
  visit: 'New Visit',
  notify: 'Notify Parent',
  referral: 'Referrals',
  immunisation: 'Immunisations',
  medical_exam: 'Medical Exam',
  medicine_stock: 'Medicine Stock',
  emergency_contact: 'Emergency Contact',
  close_stay: 'Close Sick Bay Stay',
  give_treatment: 'Give Treatment',
  first_aid: 'Log First Aid',
  find_learner: 'Find Learner',
  contact_check: 'Contact Check',
  follow_up: 'Vaccines & Screening',
  stock_request: 'Medicine Stock Request',
  boarder_history: 'Boarder History',
  update_stay: 'Update Stay',
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

const emptyForm = {
  studentName: '',
  reason: '',
  diagnosis: '',
  outcome: 'Treated and Released',
  visitDate: todayISO(),
  subject: 'School follow-up',
  message: '',
  referredTo: 'School clinic / referral centre',
  vaccineName: '',
  dueDate: todayISO(),
  examType: 'Routine screening',
  results: '',
  followUp: '',
  medicineName: '',
  quantity: '10',
  reorderLevel: '5',
  contactName: '',
  relationship: 'Guardian',
  phoneNumber: '',
  treatmentName: '',
  treatmentNotes: '',
  stockReason: '',
  historyNotes: '',
};

export default function NurseActionScreen({ navigation, route }) {
  const isMatronAction = Boolean(MATRON_ACTION_MAP[route?.name]);
  const actionKey = ACTION_MAP[route?.name] || 'visit';
  const actionTitle = actionTitleMap[actionKey] || 'School action';
  const apiClient = isMatronAction ? matronApi : nurseApi;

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
      const response = isMatronAction
        ? await matronApi.students(token || '')
        : await nurseApi.students(token || '');
      setStudents(response?.students || []);
    } catch (_error) {
      setStudents([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStudents(false);
  }, [isMatronAction]);

  const selectedStudent = useMemo(
    () => students.find((student) => String(student.student_id) === String(selectedStudentId)) || null,
    [selectedStudentId, students],
  );

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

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
        studentName: selectedStudent?.full_name || form.studentName || undefined,
        admissionNo: selectedStudent?.admission_no || undefined,
        visitId: route?.params?.visitId || undefined,
        visitDate: form.visitDate,
        reason: form.reason,
        diagnosis: form.diagnosis,
        outcome: form.outcome,
        subject: form.subject,
        message: form.message,
        referredTo: form.referredTo,
        vaccineName: form.vaccineName,
        dueDate: form.dueDate,
        examType: form.examType,
        results: form.results,
        followUp: form.followUp,
        medicineName: form.medicineName,
        quantity: Number(form.quantity || 0),
        reorderLevel: Number(form.reorderLevel || 0),
        contactName: form.contactName,
        relationship: form.relationship,
        phoneNumber: form.phoneNumber,
        treatmentName: form.treatmentName,
        treatmentNotes: form.treatmentNotes,
        stockReason: form.stockReason,
        historyNotes: form.historyNotes,
      };

      if (['visit', 'notify', 'referral', 'immunisation', 'medical_exam', 'emergency_contact'].includes(actionKey)) {
        if (!payload.studentId && !payload.studentName) {
          Alert.alert('Learner required', 'Select a learner or type a name before saving.');
          return;
        }
      }

      if (actionKey === 'notify' && !payload.message.trim()) {
        Alert.alert('Message required', 'Write the parent notification before saving.');
        return;
      }

      setSaving(true);
      const response = await apiClient.saveAction(token, payload);
      Alert.alert('Saved', response?.message || 'Action saved successfully.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Save failed', error?.message || 'The action could not be saved to the database.');
    } finally {
      setSaving(false);
    }
  };

  const renderStudentPicker = () => (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionLabel}>Learner</Text>
      {loading ? (
        <ActivityIndicator style={{ marginBottom: 6 }} color={COLORS.primary} />
      ) : null}
      {students.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.studentList}>
          {students.map((student) => (
            <TouchableOpacity
              key={student.student_id}
              style={[styles.studentPill, selectedStudentId === String(student.student_id) && styles.studentPillActive]}
              onPress={() => {
                setSelectedStudentId(String(student.student_id));
                updateField('studentName', student.full_name || '');
              }}>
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
      case 'notify':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Subject</Text>
              <TextInput style={styles.input} value={form.subject} onChangeText={(value) => updateField('subject', value)} />
              <Text style={styles.sectionLabel}>Message</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={form.message}
                onChangeText={(value) => updateField('message', value)}
                multiline
                textAlignVertical="top"
                placeholder="Message to parent or guardian"
                placeholderTextColor="#8A9A95"
              />
            </View>
          </>
        );
      case 'referral':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Referral destination</Text>
              <TextInput style={styles.input} value={form.referredTo} onChangeText={(value) => updateField('referredTo', value)} />
              <Text style={styles.sectionLabel}>Reason</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.reason} onChangeText={(value) => updateField('reason', value)} multiline textAlignVertical="top" />
            </View>
          </>
        );
      case 'immunisation':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Vaccine</Text>
              <TextInput style={styles.input} value={form.vaccineName} onChangeText={(value) => updateField('vaccineName', value)} placeholder="e.g. Tetanus booster" />
              <Text style={styles.sectionLabel}>Due date</Text>
              <TextInput style={styles.input} value={form.dueDate} onChangeText={(value) => updateField('dueDate', value)} placeholder="YYYY-MM-DD" />
            </View>
          </>
        );
      case 'medical_exam':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Exam type</Text>
              <TextInput style={styles.input} value={form.examType} onChangeText={(value) => updateField('examType', value)} />
              <Text style={styles.sectionLabel}>Findings / results</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.results} onChangeText={(value) => updateField('results', value)} multiline textAlignVertical="top" />
              <Text style={styles.sectionLabel}>Follow-up plan</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.followUp} onChangeText={(value) => updateField('followUp', value)} multiline textAlignVertical="top" />
            </View>
          </>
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
      case 'emergency_contact':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Contact name</Text>
              <TextInput style={styles.input} value={form.contactName} onChangeText={(value) => updateField('contactName', value)} />
              <Text style={styles.sectionLabel}>Relationship</Text>
              <TextInput style={styles.input} value={form.relationship} onChangeText={(value) => updateField('relationship', value)} />
              <Text style={styles.sectionLabel}>Phone</Text>
              <TextInput style={styles.input} value={form.phoneNumber} onChangeText={(value) => updateField('phoneNumber', value)} keyboardType="phone-pad" />
            </View>
          </>
        );
      case 'close_stay':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Discharge summary</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={form.diagnosis}
                onChangeText={(value) => updateField('diagnosis', value)}
                multiline
                textAlignVertical="top"
                placeholder="Describe outcome and treatment given"
                placeholderTextColor="#8A9A95"
              />
              <Text style={styles.sectionLabel}>Outcome</Text>
              <TextInput style={styles.input} value={form.outcome} onChangeText={(value) => updateField('outcome', value)} />
            </View>
          </>
        );
      case 'give_treatment':
      case 'first_aid':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Treatment / first aid</Text>
              <TextInput style={styles.input} value={form.treatmentName} onChangeText={(value) => updateField('treatmentName', value)} placeholder="e.g. Paracetamol, wound care, first aid note" />
              <Text style={styles.sectionLabel}>Treatment notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.treatmentNotes} onChangeText={(value) => updateField('treatmentNotes', value)} multiline textAlignVertical="top" />
              <Text style={styles.sectionLabel}>Outcome</Text>
              <TextInput style={styles.input} value={form.outcome} onChangeText={(value) => updateField('outcome', value)} />
            </View>
          </>
        );
      case 'find_learner':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Learner notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={form.reason}
                onChangeText={(value) => updateField('reason', value)}
                multiline
                textAlignVertical="top"
                placeholder="Record the learner profile check or follow-up note"
                placeholderTextColor="#8A9A95"
              />
            </View>
          </>
        );
      case 'contact_check':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Emergency contact</Text>
              <TextInput style={styles.input} value={form.contactName} onChangeText={(value) => updateField('contactName', value)} placeholder="Contact name" />
              <Text style={styles.sectionLabel}>Relationship</Text>
              <TextInput style={styles.input} value={form.relationship} onChangeText={(value) => updateField('relationship', value)} />
              <Text style={styles.sectionLabel}>Phone number</Text>
              <TextInput style={styles.input} value={form.phoneNumber} onChangeText={(value) => updateField('phoneNumber', value)} keyboardType="phone-pad" />
              <Text style={styles.sectionLabel}>Check notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.reason} onChangeText={(value) => updateField('reason', value)} multiline textAlignVertical="top" placeholder="Travel clearance or contact status notes" />
            </View>
          </>
        );
      case 'follow_up':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Vaccine / screening</Text>
              <TextInput style={styles.input} value={form.vaccineName} onChangeText={(value) => updateField('vaccineName', value)} placeholder="e.g. Tetanus booster" />
              <Text style={styles.sectionLabel}>Due date</Text>
              <TextInput style={styles.input} value={form.dueDate} onChangeText={(value) => updateField('dueDate', value)} placeholder="YYYY-MM-DD" />
              <Text style={styles.sectionLabel}>Follow-up note</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.followUp} onChangeText={(value) => updateField('followUp', value)} multiline textAlignVertical="top" />
            </View>
          </>
        );
      case 'stock_request':
        return (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>Medicine</Text>
            <TextInput style={styles.input} value={form.medicineName} onChangeText={(value) => updateField('medicineName', value)} placeholder="Medicine name" />
            <Text style={styles.sectionLabel}>Quantity requested</Text>
            <TextInput style={styles.input} value={form.quantity} onChangeText={(value) => updateField('quantity', value.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
            <Text style={styles.sectionLabel}>Reason</Text>
            <TextInput style={[styles.input, styles.textArea]} value={form.stockReason} onChangeText={(value) => updateField('stockReason', value)} multiline textAlignVertical="top" />
          </View>
        );
      case 'boarder_history':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>History notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.historyNotes} onChangeText={(value) => updateField('historyNotes', value)} multiline textAlignVertical="top" placeholder="Recent visits, chronic conditions or notes" />
            </View>
          </>
        );
      default:
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Complaint</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.reason} onChangeText={(value) => updateField('reason', value)} multiline textAlignVertical="top" />
              <Text style={styles.sectionLabel}>Diagnosis</Text>
              <TextInput style={[styles.input, styles.textArea]} value={form.diagnosis} onChangeText={(value) => updateField('diagnosis', value)} multiline textAlignVertical="top" />
              <Text style={styles.sectionLabel}>Visit date</Text>
              <TextInput style={styles.input} value={form.visitDate} onChangeText={(value) => updateField('visitDate', value)} placeholder="YYYY-MM-DD" />
              <Text style={styles.sectionLabel}>Outcome</Text>
              <TextInput style={styles.input} value={form.outcome} onChangeText={(value) => updateField('outcome', value)} />
            </View>
          </>
        );
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title={actionTitle} subtitle="Save to school health database" navigation={navigation} fallbackRoute={isMatronAction ? 'MatronDashboard' : 'NurseDashboard'} />
      <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadStudents(true)} colors={['#0F6E56']} tintColor="#0F6E56" />}>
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
  keyboardScreen: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 180 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS,
    borderWidth: 1,
    borderColor: '#DCE7E3',
    padding: 14,
    marginBottom: 14,
  },
  sectionLabel: { fontSize: 12.5, fontWeight: '700', color: '#1F2937', marginBottom: 8, marginTop: 2 },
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
  keyboardScreen: { flex: 1, justifyContent: 'center' },
});
