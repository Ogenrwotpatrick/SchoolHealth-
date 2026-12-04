import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

// Read-only view of the audit log, summarised per staff member.
export default function StaffActivityList({ items }) {
  return (
    <View style={styles.box}>
      {items.map((a) => (
        <View key={a.id} style={styles.row}>
          <Text style={styles.who}>{a.who}</Text>
          <Text style={styles.what}>{a.what}</Text>
          <Text style={styles.when}>{a.when}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  who: { width: 100, color: '#0F172A', fontSize: 12.5, fontWeight: '800' },
  what: { flex: 1, color: '#1E2927', fontSize: 12.5 },
  when: { color: '#6B7280', fontSize: 11.5 },
});