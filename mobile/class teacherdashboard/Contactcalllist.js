import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// For the Emergency Access screen: contacts in priority order, one tap to call.
export default function ContactCallList({ contacts }) {
  const ordered = [...contacts].sort((a, b) => (Number(a.priority_order ?? 99) - Number(b.priority_order ?? 99)));

  return ordered.map((c) => {
    const contactId = c.contact_id ?? c.emergency_contact_id ?? c.id;
    const fullName = c.full_name ?? c.contact_name ?? 'Emergency contact';
    const phone = c.phone ?? c.phone_number ?? '';
    const relationship = c.relationship ?? 'Guardian';
    const priority = c.priority_order ?? 1;

    return (
      <Pressable
        key={contactId ?? `${fullName}-${priority}`}
        style={styles.row}
        onPress={() => {
          if (phone) {
            Linking.openURL(`tel:${phone}`);
          }
        }}
      >
        <Text style={styles.rank}>{priority}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{fullName}</Text>
          <Text style={styles.meta}>{relationship}{phone ? ` · ${phone}` : ''}</Text>
        </View>
        <MaterialCommunityIcons name="phone" size={22} color="#0F6E56" />
      </Pressable>
    );
  });
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  rank: { width: 28, color: '#0F6E56', fontSize: 18, fontWeight: '900' },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  meta: { color: '#6B7280', fontSize: 12, marginTop: 2 },
});