import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function StatRow({ stats = [] }) {
  return (
    <View style={styles.row}>
      {stats.map((stat) => (
        <View key={stat.key || stat.label} style={[styles.card, { backgroundColor: stat.tint ? `${stat.tint}18` : '#E7F7F1' }]}>
          <Text style={styles.value}>{stat.value}</Text>
          <Text style={styles.label}>{stat.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  card: { width: '47%', borderRadius: 12, padding: 12, marginBottom: 10 },
  value: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
  label: { fontSize: 11, color: '#475569', marginTop: 4 },
});
