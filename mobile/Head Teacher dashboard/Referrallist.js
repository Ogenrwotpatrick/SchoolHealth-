import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

// Open referrals: learners not yet back at school.
export default function ReferralList({ items }) {
  if (!items.length) return <Text style={styles.empty}>No open referrals.</Text>;

  return items.map((r) => (
    <View key={r.id} style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{r.name}</Text>
        <Text style={styles.meta}>{r.facility}</Text>
      </View>
      <Text style={[styles.days, r.days > 5 && styles.late]}>{r.days} days out</Text>
    </View>
  ));
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  meta: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  days: { color: '#B45309', fontSize: 12, fontWeight: '800' },
  late: { color: '#B91C1C' },
  empty: { color: '#6B7280', fontSize: 13 },
});