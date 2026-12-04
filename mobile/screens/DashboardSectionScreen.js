import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { studentApi } from '../services/api';

const formatDate = (value) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatValue = (value) => (value === null || value === undefined || value === '') ? 'N/A' : String(value);

export default function DashboardSectionScreen({ navigation, route }) {
  const { title, subtitle, icon, type, data = [], token } = route.params || {};
  const [sectionItems, setSectionItems] = useState(Array.isArray(data) ? data : []);
  const [contacts, setContacts] = useState(Array.isArray(data) ? data : []);
  const [notifications, setNotifications] = useState([]);
  const [editingContact, setEditingContact] = useState(null);
  const [form, setForm] = useState({ contactName: '', relationship: '', phoneNumber: '', email: '', isPrimary: false });

  React.useEffect(() => {
    setSectionItems(Array.isArray(data) ? data : []);
    setContacts(Array.isArray(data) ? data : []);
    setNotifications(Array.isArray(data) ? data : []);
  }, [data]);

  const refreshSection = useCallback(async (showError = true) => {
    if (!token) return;

    const loaders = {
      healthProfile: async () => {
        const result = await studentApi.healthProfile(token);
        return result.healthProfile ? [result.healthProfile] : [];
      },
      allergies: async () => (await studentApi.allergies(token)).allergies || [],
      immunisations: async () => (await studentApi.immunisations(token)).immunisations || [],
      clinicVisits: async () => (await studentApi.clinicVisits(token)).clinicVisits || [],
      referrals: async () => (await studentApi.referrals(token)).referrals || [],
      examinations: async () => (await studentApi.examinations(token)).examinations || [],
      emergencyContacts: async () => (await studentApi.emergencyContacts(token)).emergencyContacts || [],
      notifications: async () => (await studentApi.notifications(token)).notifications || [],
    };

    try {
      const rows = loaders[type] ? await loaders[type]() : [];
      if (type === 'emergencyContacts') setContacts(rows);
      else if (type === 'notifications') setNotifications(rows);
      else setSectionItems(rows);
    } catch (error) {
      if (showError) Alert.alert('Unable to refresh this record', error.message);
    }
  }, [token, type]);

  useFocusEffect(useCallback(() => {
    if (!token) return undefined;
    let active = true;
    const load = (showError) => {
      if (active) refreshSection(showError);
    };
    load(true);
    const refreshTimer = setInterval(() => load(false), 30000);
    return () => {
      active = false;
      clearInterval(refreshTimer);
    };
  }, [refreshSection, token]));

  const sectionData = sectionItems;

  const saveContact = async () => {
    if (!token) return;
    const contactName = form.contactName.trim();
    const relationship = form.relationship.trim();
    const phoneNumber = form.phoneNumber.trim();
    if (!contactName || !relationship || !phoneNumber) {
      Alert.alert('Missing fields', 'Contact name, relationship, and phone number are required.');
      return;
    }

    try {
      const payload = {
        contactName,
        relationship,
        phoneNumber,
        email: form.email.trim(),
        isPrimary: form.isPrimary,
      };

      if (editingContact) {
        await studentApi.updateEmergencyContact(token, editingContact.emergency_contact_id, payload);
      } else {
        await studentApi.addEmergencyContact(token, payload);
      }

      // Read back from the API so the screen reflects the row persisted in MySQL.
      const savedContacts = await studentApi.emergencyContacts(token);
      setContacts(savedContacts.emergencyContacts || []);
      setEditingContact(null);
      setForm({ contactName: '', relationship: '', phoneNumber: '', email: '', isPrimary: false });
    } catch (error) {
      Alert.alert('Unable to save contact', error.message);
    }
  };

  const removeContact = async (contact) => {
    if (!token || !contact?.emergency_contact_id) return;
    Alert.alert('Remove contact', `Delete ${contact.contact_name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await studentApi.deleteEmergencyContact(token, contact.emergency_contact_id);
          setContacts((list) => list.filter((item) => item.emergency_contact_id !== contact.emergency_contact_id));
        } catch (error) {
          Alert.alert('Remove failed', error.message);
        }
      } },
    ]);
  };

  const dismissNotification = async (notificationId) => {
    try {
      await studentApi.dismissNotification(token, notificationId);
      setNotifications((items) => items.filter((item) => item.notification_id !== notificationId));
      setSectionItems((items) => items.filter((item) => item.notification_id !== notificationId));
    } catch (error) {
      Alert.alert('Unable to dismiss notification', error.message);
    }
  };

  const dismissAllNotifications = async () => {
    try {
      await studentApi.dismissAllNotifications(token);
      setNotifications([]);
      setSectionItems([]);
    } catch (error) {
      Alert.alert('Unable to clear notifications', error.message);
    }
  };

  const renderSectionBody = () => {
    if (type === 'healthProfile') {
      const profile = sectionData[0] || null;
      if (!profile) return <Text style={styles.empty}>No health profile record available yet.</Text>;
      return (
        <View style={styles.detailList}>
          {[
            ['Blood group', profile.blood_group],
            ['Height', profile.height_cm ? `${profile.height_cm} cm` : null],
            ['Weight', profile.weight_kg ? `${profile.weight_kg} kg` : null],
            ['BMI', profile.bmi],
            ['Insurance provider', profile.insurance_provider],
            ['Policy number', profile.insurance_policy_no],
            ['Notes', profile.notes],
          ].map(([label, value]) => (
            <View key={label} style={styles.rowItem}>
              <Text style={styles.labelText}>{label}</Text>
              <Text style={styles.valueText}>{formatValue(value)}</Text>
            </View>
          ))}
        </View>
      );
    }

    if (type === 'allergies') {
      if (!sectionData.length) return <Text style={styles.empty}>No allergy or chronic condition records available.</Text>;
      return sectionData.map((item) => (
        <View key={item.allergy_id || item.allergen} style={styles.cardItem}>
          <Text style={styles.cardTitle}>{item.allergen}</Text>
          <Text style={styles.valueText}>Reaction: {formatValue(item.reaction)}</Text>
          <Text style={styles.valueText}>Severity: {formatValue(item.severity)}</Text>
          <Text style={styles.valueText}>Notes: {formatValue(item.notes)}</Text>
        </View>
      ));
    }

    if (type === 'immunisations') {
      if (!sectionData.length) return <Text style={styles.empty}>No immunisation history recorded.</Text>;
      return sectionData.map((item) => (
        <View key={item.immunisation_id || item.vaccine_name} style={styles.cardItem}>
          <Text style={styles.cardTitle}>{item.vaccine_name}</Text>
          <Text style={styles.valueText}>Administered: {formatDate(item.administered_date)}</Text>
          <Text style={styles.valueText}>Due date: {formatDate(item.due_date)}</Text>
          <Text style={[styles.statusBadge, item.status === 'overdue' && styles.overdueBadge]}>{item.status || 'up-to-date'}</Text>
          <Text style={styles.valueText}>Notes: {formatValue(item.notes)}</Text>
        </View>
      ));
    }

    if (type === 'clinicVisits') {
      if (!sectionData.length) return <Text style={styles.empty}>No clinic visits recorded.</Text>;
      return sectionData.map((item) => (
        <View key={item.clinic_visit_id || item.visit_date} style={styles.cardItem}>
          <Text style={styles.cardTitle}>{item.clinic_name}</Text>
          <Text style={styles.valueText}>Visit date: {formatDate(item.visit_date)}</Text>
          <Text style={styles.valueText}>Reason: {formatValue(item.reason)}</Text>
          <Text style={styles.valueText}>Diagnosis: {formatValue(item.diagnosis)}</Text>
          <Text style={styles.valueText}>Treatment: {formatValue(item.treatment)}</Text>
          <Text style={styles.valueText}>Outcome: {formatValue(item.outcome)}</Text>
        </View>
      ));
    }

    if (type === 'referrals') {
      if (!sectionData.length) return <Text style={styles.empty}>No referral records available.</Text>;
      return sectionData.map((item) => (
        <View key={item.referral_id || item.referral_date} style={styles.cardItem}>
          <Text style={styles.cardTitle}>{item.referred_to}</Text>
          <Text style={styles.valueText}>Referral Date: {formatDate(item.referral_date)}</Text>
          <Text style={styles.valueText}>Reason: {formatValue(item.reason)}</Text>
          <Text style={styles.valueText}>Status: {formatValue(item.status)}</Text>
          <Text style={styles.valueText}>Outcome: {formatValue(item.outcome)}</Text>
        </View>
      ));
    }

    if (type === 'examinations') {
      if (!sectionData.length) return <Text style={styles.empty}>No examination records available.</Text>;
      return sectionData.map((item) => (
        <View key={item.examination_id || item.examination_type} style={styles.cardItem}>
          <Text style={styles.cardTitle}>{item.examination_type}</Text>
          <Text style={styles.valueText}>Date: {formatDate(item.examination_date)}</Text>
          <Text style={styles.valueText}>Results: {formatValue(item.results)}</Text>
          <Text style={styles.valueText}>Follow-up: {formatValue(item.follow_up)}</Text>
        </View>
      ));
    }

    if (type === 'notifications') {
      return (
        <View>
          {notifications.length > 0 ? (
            <Pressable style={styles.clearAllButton} onPress={dismissAllNotifications}>
              <Text style={styles.clearAllText}>Clear All</Text>
            </Pressable>
          ) : null}
          {notifications.length === 0 ? <Text style={styles.empty}>No pending alerts.</Text> : null}
          {notifications.map((item) => (
            <View key={item.notification_id} style={styles.cardItem}>
              <View style={styles.contactHeader}>
                <Text style={styles.cardTitle}>{item.subject}</Text>
                <Pressable onPress={() => dismissNotification(item.notification_id)} style={styles.dismissButton} accessibilityLabel="Dismiss notification">
                  <Text style={styles.dismissText}>×</Text>
                </Pressable>
              </View>
              <Text style={styles.valueText}>From: {formatValue(item.sender_name)}</Text>
              <Text style={styles.valueText}>Sent: {formatDate(item.sent_at)}</Text>
              <Text style={styles.valueText}>{formatValue(item.message)}</Text>
            </View>
          ))}
        </View>
      );
    }

    if (type === 'emergencyContacts') {
      return (
        <View>
          <View style={styles.formCard}>
            <Text style={styles.cardTitle}>{editingContact ? 'Edit Contact' : 'Add Contact'}</Text>
            <TextInput
              value={form.contactName}
              onChangeText={(text) => setForm((previous) => ({ ...previous, contactName: text }))}
              placeholder="Contact name"
              style={styles.input}
            />
            <TextInput
              value={form.relationship}
              onChangeText={(text) => setForm((previous) => ({ ...previous, relationship: text }))}
              placeholder="Relationship"
              style={styles.input}
            />
            <TextInput
              value={form.phoneNumber}
              onChangeText={(text) => setForm((previous) => ({ ...previous, phoneNumber: text }))}
              placeholder="Phone number"
              keyboardType="phone-pad"
              style={styles.input}
            />
            <TextInput
              value={form.email}
              onChangeText={(text) => setForm((previous) => ({ ...previous, email: text }))}
              placeholder="Email (optional)"
              keyboardType="email-address"
              style={styles.input}
            />
            <Pressable onPress={() => setForm((previous) => ({ ...previous, isPrimary: !previous.isPrimary }))} style={styles.checkboxRow}>
              <MaterialCommunityIcons name={form.isPrimary ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color="#176B55" />
              <Text style={styles.checkboxLabel}>Set as primary emergency contact</Text>
            </Pressable>
            <Pressable style={styles.primaryButton} onPress={saveContact}>
              <Text style={styles.primaryButtonText}>{editingContact ? 'Save changes' : 'Add contact'}</Text>
            </Pressable>
            {editingContact ? (
              <Pressable style={styles.secondaryButton} onPress={() => {
                setEditingContact(null);
                setForm({ contactName: '', relationship: '', phoneNumber: '', email: '', isPrimary: false });
              }}>
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </Pressable>
            ) : null}
          </View>

          {contacts.length === 0 ? <Text style={styles.empty}>No emergency contacts added yet.</Text> : null}
          {contacts.map((contact) => (
            <View key={contact.emergency_contact_id || contact.phone_number} style={styles.cardItem}>
              <View style={styles.contactHeader}>
                <Text style={styles.cardTitle}>{contact.contact_name}</Text>
                {contact.is_primary ? <Text style={styles.primaryPill}>Primary</Text> : null}
              </View>
              <Text style={styles.valueText}>Relationship: {formatValue(contact.relationship)}</Text>
              <Text style={styles.valueText}>Phone: {formatValue(contact.phone_number)}</Text>
              <Text style={styles.valueText}>Email: {formatValue(contact.email)}</Text>
              <View style={styles.contactActions}>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={() => {
                    setEditingContact(contact);
                    setForm({
                      contactName: contact.contact_name || '',
                      relationship: contact.relationship || '',
                      phoneNumber: contact.phone_number || '',
                      email: contact.email || '',
                      isPrimary: Boolean(contact.is_primary),
                    });
                  }}
                >
                  <Text style={styles.secondaryButtonText}>Edit</Text>
                </Pressable>
                <Pressable style={styles.dangerButton} onPress={() => removeContact(contact)}>
                  <Text style={styles.dangerButtonText}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      );
    }

    return <Text style={styles.empty}>No entries are available in this section.</Text>;
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate('StudentHome');
        }}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#172321" />
        </Pressable>
        <Text style={styles.title}>{title}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <MaterialCommunityIcons name={icon} size={34} color="#176B55" />
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.text}>{subtitle}</Text>
        </View>

        {renderSectionBody()}
        <Text style={styles.footerText}>© {new Date().getFullYear()} Elite School. All rights reserved.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8, paddingHorizontal: 20, paddingTop: 14 },
  title: { fontSize: 19, color: '#172321', fontWeight: '700', flex: 1 },
  content: { padding: 20, paddingBottom: 42 },
  card: { marginBottom: 18, padding: 22, borderRadius: 14, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#DCE3DF' },
  cardTitle: { color: '#172321', fontSize: 18, fontWeight: '700', marginTop: 14 },
  text: { color: '#66736F', fontSize: 14, marginTop: 6 },
  empty: { color: '#66736F', fontSize: 14, lineHeight: 22, backgroundColor: '#FFF', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#DCE3DF' },
  detailList: { gap: 10 },
  rowItem: { backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#DCE3DF', padding: 16 },
  labelText: { color: '#5F6F6A', fontSize: 12, fontWeight: '700', marginBottom: 4 },
  valueText: { color: '#1F2A2A', fontSize: 13, lineHeight: 20 },
  cardItem: { backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#DCE3DF', padding: 16, marginBottom: 12 },
  clearAllButton: { alignSelf: 'flex-end', backgroundColor: '#E4F3EC', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12 },
  clearAllText: { color: '#176B55', fontSize: 13, fontWeight: '700' },
  dismissButton: { paddingHorizontal: 8, paddingVertical: 2 },
  dismissText: { color: '#8A9692', fontSize: 22, fontWeight: '700' },
  statusBadge: { alignSelf: 'flex-start', backgroundColor: '#E4F3EC', color: '#176B55', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: 11, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  overdueBadge: { backgroundColor: '#FCE7E7', color: '#B91C1C' },
  formCard: { backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#DCE3DF', padding: 16, marginBottom: 18 },
  input: { backgroundColor: '#F5F7F6', borderRadius: 10, borderWidth: 1, borderColor: '#DCE3DF', paddingHorizontal: 12, paddingVertical: 10, marginTop: 10, fontSize: 14 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 12 },
  checkboxLabel: { color: '#1F2A2A', fontSize: 13 },
  primaryButton: { backgroundColor: '#176B55', paddingVertical: 12, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  primaryButtonText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  secondaryButton: { backgroundColor: '#EAF3F0', paddingVertical: 10, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  secondaryButtonText: { color: '#176B55', fontSize: 14, fontWeight: '700' },
  dangerButton: { backgroundColor: '#FCE7E7', paddingVertical: 10, borderRadius: 10, alignItems: 'center', marginTop: 10, minWidth: 100 },
  dangerButtonText: { color: '#B91C1C', fontSize: 14, fontWeight: '700' },
  contactHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  primaryPill: { backgroundColor: '#E4F3EC', color: '#176B55', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, fontSize: 10, fontWeight: '700' },
  contactActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  footerText: { color: '#66736F', fontSize: 12, textAlign: 'center', marginTop: 24, paddingBottom: 8 },
});
