import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function BarChart({ data = [] }) {
  const maxValue = Math.max(...data.map((item) => Number(item.value || 0)), 1);

  return (
    <View style={styles.wrap}>
      {data.map((item, index) => (
        <View key={`${item.label || 'bar'}-${index}`} style={styles.row}>
          <Text style={styles.label}>{item.label}</Text>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${(Number(item.value || 0) / maxValue) * 100}%` }]} />
          </View>
          <Text style={styles.value}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { width: 60, color: '#0F172A', fontSize: 12, fontWeight: '600' },
  track: { flex: 1, height: 10, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: '#0F6E56', borderRadius: 999 },
  value: { minWidth: 20, textAlign: 'right', color: '#0F172A', fontWeight: '700' },
});
