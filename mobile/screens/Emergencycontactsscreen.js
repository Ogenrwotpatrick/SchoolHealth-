import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, RADIUS } from '../theme/theme';
import {
  getEmergencyContacts,
  addEmergencyContact,
  updateEmergencyContact,
  removeEmergencyContact,
} from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

const emptyForm = { full_name: '', relationship: '', phone: '', priority_order: '' };

export default function EmergencyContactsScreen({ navigation }) {
  const [contacts, setContacts] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(null);

  const refresh = useCallback(() => setContacts(getEmergencyContacts()), []);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  function openAdd() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      priority_order: String((contacts && contacts.length ? contacts.length : 0) + 1),
    });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(c) {
    setEditingId(c && c.contact_id ? c.contact_id : null);
    setForm({
      full_name: c && c.full_name ? c.full_name : '',
      relationship: c && c.relationship ? c.relationship : '',
      phone: c && c.phone ? c.phone : '',
      priority_order: c && c.priority_order ? String(c.priority_order) : '',
    });
    setError(null);
    setModalOpen(true);
  }

  function handleSave() {
    if (!form.full_name.trim() || !form.relationship.trim() || !form.phone.trim()) {
      setError('Fill in name, relationship and phone.');
      return;
    }

    const payload = {
      full_name: form.full_name.trim(),
      relationship: form.relationship.trim(),
      phone: form.phone.trim(),
      priority_order: Number(form.priority_order) || contacts.length + 1,
    };

    if (editingId) {
      updateEmergencyContact(editingId, payload);
    } else {
      addEmergencyContact(payload);
    }

    setModalOpen(false);
    refresh();
  }

  function handleRemove(c) {
    const contactName = c && c.full_name ? c.full_name : 'this contact';
    Alert.alert(
      'Remove contact',
      `Remove ${contactName} from your emergency contacts?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            if (c && c.contact_id) {
              removeEmergencyContact(c.contact_id);
            }
            refresh();
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader
        title="Emergency Contacts"
        subtitle="Actions 9-11 - add, edit, remove"
        navigation={navigation}
        right={
          <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
            <MaterialCommunityIcons name="plus" size={16} color="#fff" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {contacts.length === 0 ? (
          <View style={styles.warnBanner}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={COLORS.red} />
            <Text style={styles.warnText}>
              You have no emergency contact on file. School rules require at least one before you can board or travel - add one now.
            </Text>
          </View>
        ) : null}

        {contacts.map((c) => (
          <View key={c.contact_id} style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{c.full_name.charAt(0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{c.full_name}</Text>
              <Text style={styles.metaLine}>
                {c.relationship} · Priority {c.priority_order}
              </Text>
              <Text style={styles.phoneLine}>{c.phone}</Text>
            </View>
            <View style={styles.cardActions}>
              <TouchableOpacity style={styles.iconBtn} onPress={() => openEdit(c)} hitSlop={8}>
                <MaterialCommunityIcons name="pencil-outline" size={17} color={COLORS.teal} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={() => handleRemove(c)} hitSlop={8}>
                <MaterialCommunityIcons name="trash-can-outline" size={17} color={COLORS.red} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editingId ? 'Edit contact' : 'Add emergency contact'}</Text>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Text style={styles.label}>Full name</Text>
            <TextInput
              style={styles.input}
              value={form.full_name}
              onChangeText={(t) => setForm((f) => ({ ...f, full_name: t }))}
              placeholder="e.g. John Kiiza"
              placeholderTextColor="#9AA6A0"
            />

            <Text style={styles.label}>Relationship</Text>
            <TextInput
              style={styles.input}
              value={form.relationship}
              onChangeText={(t) => setForm((f) => ({ ...f, relationship: t }))}
              placeholder="e.g. Father, Mother, Guardian"
              placeholderTextColor="#9AA6A0"
            />

            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              value={form.phone}
              onChangeText={(t) => setForm((f) => ({ ...f, phone: t }))}
              placeholder="07XX-XXXXXX"
              placeholderTextColor="#9AA6A0"
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Priority (1 = call first)</Text>
            <TextInput
              style={styles.input}
              value={form.priority_order}
              onChangeText={(t) => setForm((f) => ({ ...f, priority_order: t.replace(/\D/g, '') }))}
              placeholder="1"
              placeholderTextColor="#9AA6A0"
              keyboardType="number-pad"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save contact</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingTop: 6, paddingBottom: 40 },

  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.teal, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  addBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '700' },

  warnBanner: { flexDirection: 'row', gap: 8, backgroundColor: COLORS.redTint, borderRadius: 8, padding: 12, marginBottom: 14 },
  warnText: { flex: 1, fontSize: 12, color: COLORS.red, lineHeight: 17 },

  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS, padding: 14, marginBottom: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  metaLine: { fontSize: 11.5, color: COLORS.muted, marginTop: 2 },
  phoneLine: { fontSize: 12.5, color: COLORS.ink, marginTop: 2, fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },

  modalBg: { flex: 1, backgroundColor: 'rgba(16,16,16,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.ink, marginBottom: 12 },
  errorText: { color: COLORS.red, fontSize: 12.5, marginBottom: 8 },
  label: { fontSize: 12, color: COLORS.muted, fontWeight: '600', marginTop: 10, marginBottom: 5 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: COLORS.ink, backgroundColor: '#FAFBFA' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingVertical: 13, alignItems: 'center' },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.ink },
  saveBtn: { flex: 1, backgroundColor: COLORS.teal, borderRadius: 8, paddingVertical: 13, alignItems: 'center' },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
