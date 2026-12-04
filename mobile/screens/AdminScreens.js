import React, { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import BubbleChart from '../components/charts/BubbleChart';
import PieChart from '../components/charts/PieChart';
import { adminApi } from '../services/api';
import { COLORS } from '../theme/theme';
import { getTimeGreeting } from '../utils/greeting';

const isStrongStaffPassword = (value) => value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9\s]/.test(value);

const getAuthorizedDashboard = (role) => {
  if (role === 'Administrator') return 'AdminDashboard';
  if (role === 'School Nurse') return 'NurseDashboard';
  if (role === 'Matron') return 'MatronDashboard';
  if (role === 'Head Teacher') return 'HeadTeacherDashboard';
  if (role === 'Class Teacher') return 'ClassTeacherDashboard';
  return null;
};

const blankStudent = {
  admissionNo: '', registrationNo: '', firstName: '', lastName: '', dateOfBirth: '', gender: '',
  schoolLevel: '', email: '', personalPhone: '', guardianPhone: '', password: '', bloodGroup: '', heightCm: '', weightKg: '',
  specialNeeds: '', insuranceProvider: '',
};

const genderOptions = ['Male', 'Female'];
const schoolLevelOptions = [
  'Nursery 1', 'Nursery 2', 'Nursery 3',
  'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6', 'Primary 7',
  'Secondary 1', 'Secondary 2', 'Secondary 3', 'Secondary 4', 'Secondary 5', 'Secondary 6', 'Secondary 7', 'Secondary 8', 'Secondary 9',
];

function formatISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(value) {
  if (!value) return 'Select date';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Field({ label, value, onChangeText, secureTextEntry, keyboardType = 'default', placeholder = '' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput
    style={styles.input} value={value} onChangeText={onChangeText} secureTextEntry={secureTextEntry}
    keyboardType={keyboardType} autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'} placeholder={placeholder}
    returnKeyType="next" blurOnSubmit={false} textContentType="none"
  /></View>;
}

function SelectorField({ label, value, placeholder, options, onSelect }) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.dateSelector} onPress={() => setVisible(true)}>
        <Text style={[styles.dateSelectorText, !value && styles.dateSelectorPlaceholder]}>
          {value || placeholder}
        </Text>
      </Pressable>

      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setVisible(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>{label}</Text>
            <ScrollView style={styles.modalList} contentContainerStyle={styles.modalListContent}>
              {options.map((option) => (
                <Pressable
                  key={option}
                  style={[styles.modalOption, value === option && styles.modalOptionSelected]}
                  onPress={() => {
                    onSelect(option);
                    setVisible(false);
                  }}
                >
                  <Text style={[styles.modalOptionText, value === option && styles.modalOptionTextSelected]}>{option}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function getToken() { return AsyncStorage.getItem('auth_token'); }

function BackHeader({ navigation, title, onBack }) {
  const goBack = () => {
    if (typeof onBack === 'function') {
      onBack();
      return;
    }
    if (navigation && navigation.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation?.navigate?.('AdminDashboard');
  };

  return (
    <View style={styles.topRowWithBack}>
      <Pressable style={styles.headerButton} onPress={goBack}>
        <Text style={styles.headerButtonIcon}>←</Text>
      </Pressable>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const getAcademicYearLabel = () => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const startYear = now.getMonth() >= 6 ? currentYear : currentYear - 1;
  return `${startYear}/${startYear + 1}`;
};

export function AdminDashboardScreen({ navigation, route }) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const actionScrollerHeight = Math.max(260, Math.min(420, windowHeight * 0.48));
  const actionCardWidth = windowWidth >= 700 ? '31%' : '48%';

  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [name, setName] = useState(route.params?.full_name || 'Administrator');
  const [token, setToken] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { height } = useWindowDimensions();

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Do you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(['auth_token', 'auth_role', 'auth_full_name']);
          navigation.reset({ index: 0, routes: [{ name: 'PortalEntry' }] });
        },
      },
    ]);
  };

  useFocusEffect(useCallback(() => {
    let active = true;

    const verifyAccess = async () => {
      const routeRole = route.params?.role || (await AsyncStorage.getItem('auth_role')) || '';
      const normalizedRole = String(routeRole || '').trim();

      if (normalizedRole !== 'Administrator') {
        const validRoute = getAuthorizedDashboard(await AsyncStorage.getItem('auth_role')) || 'StaffSignIn';
        Alert.alert('Access denied', 'This dashboard is only for administrators.');
        navigation.reset({
          index: 0,
          routes: [{
            name: validRoute,
            params: {
              role: validRoute === 'StaffSignIn' ? undefined : (await AsyncStorage.getItem('auth_role')) || 'Administrator',
              full_name: await AsyncStorage.getItem('auth_full_name') || '',
            },
          }],
        });
        return;
      }

      const value = await getToken();
      if (!value) {
        navigation.reset({ index: 0, routes: [{ name: 'StaffSignIn' }] });
        return;
      }

      const [userName, studentResult, dashboardResult] = await Promise.all([
        AsyncStorage.getItem('auth_full_name'),
        adminApi.students(value),
        adminApi.dashboard(value),
      ]);

      if (active) {
        setToken(value);
        setName(userName || 'Administrator');
        setStudents(studentResult.students || []);
        setSummary(dashboardResult);
      }
    };

    verifyAccess().catch((error) => Alert.alert('Unable to load admin dashboard', error.message));
    return () => { active = false; };
  }, [navigation, refreshKey, route.params?.role]));
  const open = (section) => navigation.navigate('AdminManagement', { section, token });
  return <SafeAreaView style={styles.screen}><ScrollView
    contentContainerStyle={styles.content}
    showsVerticalScrollIndicator={true}
    keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => {
      setRefreshing(true);
      try {
        setRefreshKey((value) => value + 1);
      } finally {
        setRefreshing(false);
      }
    }} />}
  >
    <View style={styles.topRow}>
      <View style={styles.headerTitleWrap}>
        <Text style={styles.title}>School Health Admin</Text>
        <Text style={styles.muted}>{getTimeGreeting(name || 'Administrator', 'Administrator')}</Text>
      </View>

      <Pressable style={styles.signOutButton} onPress={handleSignOut}>
        <Text style={styles.signOutIcon}>⎋</Text>
        <Text style={styles.link}>Sign out</Text>
      </Pressable>
    </View>
    <Text style={styles.section}>System overview</Text>
    <View style={styles.statsRow}>
      <View style={styles.statCard}><Text style={styles.statValue}>{summary?.students?.active ?? ''}</Text><Text style={styles.muted}>Active students</Text></View>
      <View style={styles.statCard}><Text style={styles.statValue}>{summary?.staff?.active ?? ''}</Text><Text style={styles.muted}>Active staff</Text></View>
      <View style={styles.statCard}><Text style={styles.statValue}>{summary?.classes ?? ''}</Text><Text style={styles.muted}>Classes</Text></View>
    </View>
    <View style={styles.statsRow}>
      <View style={styles.statCard}><Text style={styles.statValue}>{summary?.medicines?.lowStock ?? ''}</Text><Text style={styles.muted}>Low stock items</Text></View>
      <View style={styles.statCard}><Text style={styles.statValue}>{summary?.studentsMissingContacts ?? ''}</Text><Text style={styles.muted}>Missing contacts</Text></View>
      <View style={styles.statCard}><Text style={styles.statValue}>{summary?.terms?.current ? 'Set' : 'None'}</Text><Text style={styles.muted}>Current term</Text></View>
    </View>
    <Text style={styles.section}>School health overview</Text>
    <View style={styles.chartGrid}>
      <BubbleChart data={summary?.bubbleChart || [{ label: 'Active', value: summary?.students?.active || 0, color: '#3B82F6' }]} />
      <PieChart data={summary?.pieChart || [{ label: 'Active', value: summary?.students?.active || 1, color: '#14B8A6' }]} />
    </View>
    <Text style={styles.section}>Administration</Text>
    <ScrollView
      style={[styles.actionsScroller, { height: actionScrollerHeight }]}
      contentContainerStyle={styles.actionsGrid}
      nestedScrollEnabled
      showsVerticalScrollIndicator
    >
      <View style={styles.actionsGrid}>
        <Pressable style={[styles.actionCard, styles.actionCardPrimary, { width: actionCardWidth }]} onPress={() => navigation.navigate('RegisterStudent', { token })}>
          <Text style={styles.actionIcon}>＋</Text><Text style={styles.actionTitlePrimary}>Enrol student</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('students')}>
          <Text style={styles.actionIcon}>◉</Text><Text style={styles.actionTitle}>Manage students</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('users')}>
          <Text style={styles.actionIcon}>♙</Text><Text style={styles.actionTitle}>User accounts</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('staff')}>
          <Text style={styles.actionIcon}>♧</Text><Text style={styles.actionTitle}>Staff registry</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('terms')}>
          <Text style={styles.actionIcon}>▦</Text><Text style={styles.actionTitle}>Academic terms</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('classes')}>
          <Text style={styles.actionIcon}>▤</Text><Text style={styles.actionTitle}>Classes</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('medicines')}>
          <Text style={styles.actionIcon}>◫</Text><Text style={styles.actionTitle}>Medicine stock</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('reports')}>
          <Text style={styles.actionIcon}>▥</Text><Text style={styles.actionTitle}>Reports & alerts</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('audit')}>
          <Text style={styles.actionIcon}>≡</Text><Text style={styles.actionTitle}>Audit log</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => open('settings')}>
          <Text style={styles.actionIcon}>⚙</Text><Text style={styles.actionTitle}>System settings</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => navigation.navigate('RegisterStaff', { token })}>
          <Text style={styles.actionIcon}>♟</Text><Text style={styles.actionTitle}>Register staff</Text>
        </Pressable>
        <Pressable style={[styles.actionCard, { width: actionCardWidth }]} onPress={() => navigation.navigate('SendNotification', { token, students })}>
          <Text style={styles.actionIcon}>✉</Text><Text style={styles.actionTitle}>Send notice</Text>
        </Pressable>
      </View>
    </ScrollView>
    <Text style={styles.section}>Students ({students.length})</Text>
    {students.map((student) => <View key={student.student_id} style={styles.card}>
      <Text style={styles.studentName}>{student.full_name || student.first_name + ' ' + student.last_name}</Text>
      <Text style={styles.muted}>{student.admission_no} � {student.registration_no} � {student.status}</Text>
      <Text style={styles.muted}>{student.email}</Text>
      <Pressable onPress={() => navigation.navigate('SendNotification', { token, students, selectedStudentId: student.student_id })}><Text style={styles.link}>Message this student</Text></Pressable>
    </View>)}
    <View style={styles.footerBox}>
      <Text style={styles.footerText}>© {new Date().getFullYear()} ELITE SCHOOL • Academic Year {getAcademicYearLabel()}</Text>
    </View>
  </ScrollView></SafeAreaView>;
}

export function RegisterStudentScreen({ navigation, route }) {
  const [form, setForm] = useState(blankStudent);
  const [hasChronicCondition, setHasChronicCondition] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dobPickerKey, setDobPickerKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const change = (key) => (value) => setForm((old) => ({ ...old, [key]: value }));
  const handleDatePicked = (event, selectedDate) => {
    if (event?.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }

    if (!selectedDate || Number.isNaN(selectedDate.getTime())) return;

    change('dateOfBirth')(formatISODate(selectedDate));
    setShowDatePicker(false);
  };
  const openDobPicker = () => {
    setDobPickerKey((value) => value + 1);
    setShowDatePicker(true);
  };
  const handleWebDobText = (value) => {
    const cleaned = value.replace(/[^0-9-]/g, '').slice(0, 10);
    change('dateOfBirth')(cleaned);
    if (cleaned.length === 10) {
      setShowDatePicker(false);
    }
  };
  const genderOptionsList = useMemo(() => genderOptions, []);
  const schoolLevelOptionsList = useMemo(() => schoolLevelOptions, []);
  const submit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await adminApi.registerStudent(route.params?.token || await getToken(), {
        admissionNo: form.admissionNo, registrationNo: form.registrationNo, firstName: form.firstName,
        lastName: form.lastName, dateOfBirth: form.dateOfBirth, gender: form.gender,
        schoolLevel: form.schoolLevel, email: form.email, personalPhone: form.personalPhone, guardianPhone: form.guardianPhone, password: form.password,
        healthProfile: { bloodGroup: form.bloodGroup, heightCm: form.heightCm || undefined,
          weightKg: form.weightKg || undefined, hasChronicCondition, specialNeeds: form.specialNeeds,
          insuranceProvider: form.insuranceProvider },
      });
      Alert.alert('Student registered', 'The student account and health profile are saved. They can sign in with their admission number and password.');
      navigation.goBack();
    } catch (error) { Alert.alert('Registration failed', error.message); }
    finally { setSaving(false); }
  };
  const refreshForm = async () => {
    setRefreshing(true);
    setForm(blankStudent);
    setHasChronicCondition(false);
    await new Promise((resolve) => setTimeout(resolve, 300));
    setRefreshing(false);
  };
  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
      <ScrollView
        contentContainerStyle={styles.formContent}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshForm} colors={['#0F6E56']} tintColor="#0F6E56" />}
      >
        <BackHeader navigation={navigation} title="Register student" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AdminDashboard')} />
        <Field label="Admission number" value={form.admissionNo} onChangeText={change('admissionNo')} />
        <Field label="Registration number" value={form.registrationNo} onChangeText={change('registrationNo')} />
        <Field label="First name" value={form.firstName} onChangeText={change('firstName')} />
        <Field label="Last name" value={form.lastName} onChangeText={change('lastName')} />
        <View style={styles.field}>
          <Text style={styles.label}>Date of birth</Text>
          <Pressable style={styles.dateSelector} onPress={openDobPicker}>
            <Text style={[styles.dateSelectorText, !form.dateOfBirth && styles.dateSelectorPlaceholder]}>{formatDisplayDate(form.dateOfBirth)}</Text>
          </Pressable>
          {showDatePicker && Platform.OS === 'web' ? (
            <TextInput
              style={styles.input}
              value={form.dateOfBirth}
              placeholder="yyyy-mm-dd"
              keyboardType="numeric"
              inputMode="date"
              autoFocus
              onChangeText={handleWebDobText}
              onBlur={() => setShowDatePicker(false)}
            />
          ) : showDatePicker && Platform.OS !== 'web' && (
            <DateTimePicker
              key={dobPickerKey}
              value={form.dateOfBirth ? new Date(`${form.dateOfBirth}T12:00:00`) : new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date('1930-01-01T12:00:00')}
              maximumDate={new Date('2099-12-31T12:00:00')}
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (event?.type === 'dismissed' || !selectedDate) return;
                change('dateOfBirth')(formatISODate(selectedDate));
              }}
            />
          )}
        </View>
        <SelectorField
          label="Gender"
          value={form.gender}
          placeholder="Select gender"
          options={genderOptionsList}
          onSelect={(option) => change('gender')(option)}
        />
        <SelectorField
          label="School level"
          value={form.schoolLevel}
          placeholder="Select school level"
          options={schoolLevelOptionsList}
          onSelect={(option) => change('schoolLevel')(option)}
        />
        <Field label="Email" value={form.email} onChangeText={change('email')} keyboardType="email-address" />
        <Field label="Personal phone" value={form.personalPhone} onChangeText={change('personalPhone')} keyboardType="phone-pad" />
        <Field label="Guardian phone" value={form.guardianPhone} onChangeText={change('guardianPhone')} keyboardType="phone-pad" />
        <Field label="Initial password (8+ characters with upper/lowercase, number and symbol)" value={form.password} onChangeText={change('password')} secureTextEntry />
        <Text style={styles.section}>Health profile</Text>
        <Field label="Blood group" value={form.bloodGroup} onChangeText={change('bloodGroup')} />
        <Pressable style={styles.conditionToggle} onPress={() => setHasChronicCondition((value) => !value)}>
          <Text style={styles.secondaryText}>{hasChronicCondition ? '✓ Chronic condition recorded' : '＋ Add chronic condition flag'}</Text>
        </Pressable>
        <Field label="Height (cm)" value={form.heightCm} onChangeText={change('heightCm')} keyboardType="decimal-pad" />
        <Field label="Weight (kg)" value={form.weightKg} onChangeText={change('weightKg')} keyboardType="decimal-pad" />
        <Field label="Special needs / conditions" value={form.specialNeeds} onChangeText={change('specialNeeds')} />
        <Field label="Insurance provider" value={form.insuranceProvider} onChangeText={change('insuranceProvider')} />
        <Pressable style={styles.button} onPress={submit} disabled={saving}><Text style={styles.buttonText}>{saving ? 'Saving…' : 'Save student'}</Text></Pressable>
        <Pressable style={styles.buttonSecondary} onPress={refreshForm} disabled={saving || refreshing}><Text style={styles.secondaryText}>{refreshing ? 'Refreshing…' : 'Reset form'}</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function RegisterStaffScreen({ navigation, route }) {
  const roles = ['Administrator', 'School Nurse', 'Matron', 'Head Teacher', 'Class Teacher'];
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('School Nurse');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const submit = async () => {
    if (saving) return;
    if (!fullName.trim()) return Alert.alert('Complete staff details', 'Enter the person\'s full name.');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return Alert.alert('Email required', 'Provide a valid email address so the staff member can sign in to their dashboard.');
    }
    if (!isStrongStaffPassword(password)) return Alert.alert('Password does not meet the rules', 'Use at least 8 characters, including uppercase and lowercase letters, a number, and a special character.');
    setSaving(true);
    try {
      const payload = {
        username: (username || email.split('@')[0]).trim(),
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        role,
        password,
        status: 'Active',
        staffNumber: `STAFF-${Date.now().toString().slice(-6)}`,
      };
      await adminApi.registerStaff(route.params?.token || await getToken(), payload);
      Alert.alert('Account registered', `${fullName.trim()} can now sign in with ${email.trim().toLowerCase()} or username ${payload.username} and the password you set.`);
      navigation.goBack();
    } catch (error) { Alert.alert('Registration failed', error.message); }
    finally { setSaving(false); }
  };
  const refreshStaffForm = async () => {
    setRefreshing(true);
    setUsername('');
    setEmail('');
    setFullName('');
    setRole('School Nurse');
    setPassword('');
    await new Promise((resolve) => setTimeout(resolve, 300));
    setRefreshing(false);
  };
  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
      <ScrollView
        contentContainerStyle={styles.formContent}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshStaffForm} colors={['#0F6E56']} tintColor="#0F6E56" />}
      >
        <BackHeader navigation={navigation} title="Register staff account" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AdminDashboard')} />
        <Field label="Full name" value={fullName} onChangeText={setFullName} />
        <Field label="Username (optional; email can be used for sign in)" value={username} onChangeText={setUsername} />
        <Field label="Work email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="matron@school.ac.ug" />
        <Text style={[styles.label, { marginTop: 16 }]}>Role</Text>
        {roles.map((item) => <Pressable key={item} style={[styles.card, role === item && styles.selected]} onPress={() => setRole(item)}><Text style={styles.studentName}>{item}</Text></Pressable>)}
        <Field label="Initial password (8+ chars, uppercase, lowercase, number and special character)" value={password} onChangeText={setPassword} secureTextEntry />
        <Pressable style={styles.button} onPress={submit} disabled={saving}><Text style={styles.buttonText}>{saving ? 'Saving…' : 'Create staff account'}</Text></Pressable>
        <Pressable style={styles.buttonSecondary} onPress={() => navigation.goBack()}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function SendNotificationScreen({ navigation, route }) {
  const students = route.params?.students || [];
  const [selectedId, setSelectedId] = useState(route.params?.selectedStudentId || null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const send = async () => {
    if (!selectedId || !subject.trim() || !message.trim()) return Alert.alert('Complete the message', 'Choose a student and enter a subject and message.');
    setSending(true);
    try {
      await adminApi.sendNotification(route.params?.token || await getToken(), { studentId: selectedId, subject, message });
      Alert.alert('Notification sent', 'It will appear in the selected student’s dashboard.'); navigation.goBack();
    } catch (error) { Alert.alert('Unable to send', error.message); }
    finally { setSending(false); }
  };
  const refreshForm = async () => {
    setRefreshing(true);
    setSelectedId(route.params?.selectedStudentId || null);
    setSubject('');
    setMessage('');
    await new Promise((resolve) => setTimeout(resolve, 300));
    setRefreshing(false);
  };
  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.keyboardScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
      <ScrollView contentContainerStyle={styles.formContent} showsVerticalScrollIndicator keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshForm} colors={['#0F6E56']} tintColor="#0F6E56" />}>
        <BackHeader navigation={navigation} title="Send notification" onBack={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AdminDashboard')} />
        <Text style={styles.label}>Select student</Text>
        {students.map((student) => <Pressable key={student.student_id} onPress={() => setSelectedId(student.student_id)} style={[styles.card, selectedId === student.student_id && styles.selected]}>
          <Text style={styles.studentName}>{student.full_name || `${student.first_name} ${student.last_name}`}</Text><Text style={styles.muted}>{student.admission_no}</Text>
        </Pressable>)}
        <Field label="Subject" value={subject} onChangeText={setSubject} />
        <Field label="Message" value={message} onChangeText={setMessage} />
        <Pressable style={styles.button} onPress={send} disabled={sending}><Text style={styles.buttonText}>{sending ? 'Sending…' : 'Send notification'}</Text></Pressable>
        <Pressable style={styles.buttonSecondary} onPress={() => navigation.goBack()}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
        <Pressable style={styles.buttonSecondary} onPress={refreshForm} disabled={refreshing}><Text style={styles.secondaryText}>{refreshing ? 'Refreshing…' : 'Reset form'}</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 48 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  topRowWithBack: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  headerTitleWrap: { flex: 1 },
  footerBox: { marginTop: 20, paddingVertical: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: COLORS.border },
  footerText: { color: COLORS.muted, fontSize: 12, textAlign: 'center' },
  headerButton: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
  },
  headerButtonIcon: { color: COLORS.ink, fontSize: 22, fontWeight: '700', lineHeight: 22 },
  signOutButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  signOutIcon: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  title: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginBottom: 6 }, muted: { color: COLORS.muted, fontSize: 13, marginTop: 4 },
  section: { color: COLORS.ink, fontSize: 16, fontWeight: '700', marginTop: 22, marginBottom: 10 }, actions: { gap: 10, marginTop: 20, marginBottom: 12 },
  button: { backgroundColor: COLORS.primary, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 12 }, buttonText: { color: '#fff', fontWeight: '700' },
  buttonSecondary: { borderWidth: 1, borderColor: COLORS.primary, borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 10 }, secondaryText: { color: COLORS.primary, fontWeight: '700' },
  conditionToggle: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, marginTop: 12, alignItems: 'flex-start' },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 14, marginTop: 9 }, studentName: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  link: { color: COLORS.primary, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  statCard: { flex: 1, minHeight: 70, backgroundColor: '#fff', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  statValue: { color: COLORS.primary, fontSize: 22, fontWeight: '800' },
  chartGrid: { gap: 12, marginBottom: 12 },
  field: { marginTop: 12 }, label: { color: COLORS.ink, fontWeight: '600', fontSize: 13, marginBottom: 5 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 14, minHeight: 48, fontSize: 16, color: COLORS.ink },
  dateSelector: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  dateSelectorText: { color: COLORS.ink, fontSize: 14, fontWeight: '600' },
  dateSelectorPlaceholder: { color: COLORS.muted },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, marginRight: 8, marginBottom: 8 },
  optionChipSelected: { borderColor: COLORS.primary, backgroundColor: '#EAF3F0' },
  optionChipText: { color: COLORS.ink, fontSize: 12, fontWeight: '700' },
  optionChipTextSelected: { color: COLORS.primary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '70%' },
  modalTitle: { color: COLORS.ink, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  modalList: { maxHeight: 360 },
  modalListContent: { paddingBottom: 12 },
  modalOption: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#fff', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 8 },
  modalOptionSelected: { borderColor: COLORS.primary, backgroundColor: '#EAF3F0' },
  modalOptionText: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  modalOptionTextSelected: { color: COLORS.primary },
  selected: { borderColor: COLORS.primary, backgroundColor: '#EAF3F0' },
  actionsScroller: { width: '100%', borderRadius: 12, marginBottom: 4 },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, paddingBottom: 8 },
  actionCard: { minHeight: 88, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 10, justifyContent: 'center', alignItems: 'center' },
  actionCardPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  actionIcon: { color: COLORS.primary, fontSize: 22, lineHeight: 24, marginBottom: 4, textAlign: 'center' },
  actionTitle: { color: COLORS.ink, fontSize: 12, lineHeight: 16, fontWeight: '800', textAlign: 'center' },
  actionTitlePrimary: { color: '#fff', fontSize: 12, lineHeight: 16, fontWeight: '800', textAlign: 'center' },
  keyboardScreen: { flex: 1 },
  formContent: { padding: 16, paddingBottom: 180 },
});

