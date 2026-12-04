import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function StatRow({ stats }) {
  return (
    <View style={styles.row}>
      {stats.map((s) => (
        <View key={s.key} style={styles.card}>
          <MaterialCommunityIcons name={s.icon} size={20} color={s.tint} />
          <Text style={styles.value}>{s.value}</Text>
          <Text style={styles.label}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  card: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 10, alignItems: 'center' },
  value: { color: '#0F172A', fontSize: 20, fontWeight: '900', marginTop: 4 },
  label: { color: '#6B7280', fontSize: 10.5, marginTop: 2, textAlign: 'center' },
});