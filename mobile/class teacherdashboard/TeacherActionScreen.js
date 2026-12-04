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
import { teacherApi } from '../services/api';
import { COLORS, RADIUS } from '../theme/theme';
import ScreenHeader from '../screens/Screenheader';

const ACTION_MAP = {
  SickBayRequest: 'sick_bay',
  EmergencyPicker: 'emergency_contact',
  ClassNotices: 'class_notice',
};

const actionTitleMap = {
  sick_bay: 'Send to Sick Bay',
  emergency_contact: 'Emergency Info',
  class_notice: 'Class Notice',
};

const emptyForm = {
  studentName: '',
  reason: '',
  message: '',
  contactName: '',
  relationship: 'Guardian',
  phoneNumber: '',
  noticeTitle: 'Class reminder',
  noticeDetail: '',
};

export default function TeacherActionScreen({ navigation, route }) {
  const actionKey = ACTION_MAP[route?.name] || 'sick_bay';
  const actionTitle = actionTitleMap[actionKey] || 'Teacher action';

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
      const response = await teacherApi.students(token || '');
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
  }, []);

  const selectedStudent = useMemo(
    () => students.find((student) => String(student.student_id) === String(selectedStudentId)) || null,
    [selectedStudentId, students],
  );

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
        studentId: selectedStudentId || route?.params?.studentId || undefined,
        studentName: selectedStudent?.full_name || form.studentName || undefined,
        reason: form.reason,
        message: form.message,
        details: actionKey === 'class_notice' ? form.noticeDetail : form.reason || form.message,
        contactName: form.contactName,
        relationship: form.relationship,
        phoneNumber: form.phoneNumber,
        noticeTitle: form.noticeTitle,
        noticeDetail: form.noticeDetail,
      };

      if (['sick_bay', 'emergency_contact'].includes(actionKey) && !payload.studentId && !payload.studentName) {
        Alert.alert('Learner required', 'Select a learner before saving this action.');
        return;
      }

      if (actionKey === 'class_notice' && !payload.noticeDetail.trim()) {
        Alert.alert('Notice required', 'Add the class notice message before saving.');
        return;
      }

      setSaving(true);
      const response = await teacherApi.saveAction(token, payload);
      Alert.alert('Saved', response?.message || 'Action saved successfully.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Save failed', error?.message || 'The teacher action could not be saved to the database.');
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
      case 'sick_bay':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Reason for clinic handoff</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={form.reason}
                onChangeText={(value) => updateField('reason', value)}
                multiline
                textAlignVertical="top"
                placeholder="Describe the concern and handoff details"
              />
            </View>
          </>
        );
      case 'emergency_contact':
        return (
          <>
            {renderStudentPicker()}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionLabel}>Emergency contact name</Text>
              <TextInput style={styles.input} value={form.contactName} onChangeText={(value) => updateField('contactName', value)} />
              <Text style={styles.sectionLabel}>Relationship</Text>
              <TextInput style={styles.input} value={form.relationship} onChangeText={(value) => updateField('relationship', value)} />
              <Text style={styles.sectionLabel}>Phone number</Text>
              <TextInput style={styles.input} value={form.phoneNumber} onChangeText={(value) => updateField('phoneNumber', value)} keyboardType="phone-pad" />
            </View>
          </>
        );
      case 'class_notice':
        return (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>Notice title</Text>
            <TextInput style={styles.input} value={form.noticeTitle} onChangeText={(value) => updateField('noticeTitle', value)} />
            <Text style={styles.sectionLabel}>Message</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={form.noticeDetail}
              onChangeText={(value) => updateField('noticeDetail', value)}
              multiline
              textAlignVertical="top"
              placeholder="Share the class update or reminder"
            />
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title={actionTitle} navigation={navigation} fallbackRoute="ClassTeacherDashboard" />
      <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadStudents(true)} colors={['#0F6E56']} tintColor="#0F6E56" />}
        >
          {renderFields()}
          <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving}>
            <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save action'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  content: { padding: 20, paddingBottom: 180 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.medium,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6E9ED',
  },
  sectionLabel: { color: '#1F2937', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE5E7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 14,
    minHeight: 48,
    fontSize: 16,
    color: '#111827',
    marginBottom: 12,
  },
  textArea: { minHeight: 90, textAlignVertical: 'top' },
  studentList: { paddingBottom: 10 },
  studentPill: {
    minWidth: 120,
    backgroundColor: '#EEF4F2',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#D8E7E2',
  },
  studentPillActive: { backgroundColor: '#0F6E56', borderColor: '#0F6E56' },
  studentPillText: { color: '#0F172A', fontWeight: '700', fontSize: 13 },
  studentPillTextActive: { color: '#FFFFFF' },
  studentMeta: { color: '#6B7280', fontSize: 11, marginTop: 4 },
  studentMetaActive: { color: '#E7F7F2' },
  saveButton: {
    backgroundColor: '#0F6E56',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  avoidingView: { flex: 1 },
  keyboardScreen: { flex: 1 },
});
