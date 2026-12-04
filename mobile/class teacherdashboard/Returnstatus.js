import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const TONE = {
  'Back in class': '#0F6E56',
  'Resting in Sick Bay': '#B45309',
  'Sent Home': '#2563EB',
  Referred: '#B91C1C',
  Admitted: '#B91C1C',
};

// Outcome only. Never shows the complaint or diagnosis.
export default function ReturnStatus({ items }) {
  if (!items.length) return <Text style={styles.empty}>Nobody from your class is at the clinic.</Text>;

  return items.map((r) => (
    <View key={r.id} style={styles.row}>
      <Text style={styles.name}>{r.name}</Text>
      <View style={[styles.pill, { backgroundColor: TONE[r.outcome] || '#6B7280' }]}>
        <Text style={styles.pillText}>{r.outcome}</Text>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  empty: { color: '#6B7280', fontSize: 13 },
});