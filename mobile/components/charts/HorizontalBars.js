import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function HorizontalBars({ data = [], color = '#0F6E56' }) {
  const max = Math.max(...data.map((entry) => Number(entry.value || 0)), 1);

  return (
    <View style={styles.wrap}>
      {data.map((entry, index) => (
        <View key={`${entry.label || 'bar'}-${index}`} style={styles.row}>
          <Text style={styles.label}>{entry.label}</Text>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${(Number(entry.value || 0) / max) * 100}%`, backgroundColor: color }]} />
          </View>
          <Text style={styles.value}>{entry.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { width: 80, color: '#0F172A', fontSize: 12, fontWeight: '600' },
  track: { flex: 1, height: 10, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 999 },
  value: { minWidth: 18, textAlign: 'right', color: '#0F172A', fontWeight: '700' },
});
