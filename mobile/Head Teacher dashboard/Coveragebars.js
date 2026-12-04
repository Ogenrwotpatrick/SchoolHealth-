import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const tone = (pct) => (pct >= 85 ? '#0F6E56' : pct >= 70 ? '#B45309' : '#B91C1C');

// Percent coverage per level, with how many learners are behind.
export default function CoverageBars({ data }) {
  return (
    <View>
      {data.map((d) => (
        <View key={d.label} style={styles.row}>
          <View style={styles.top}>
            <Text style={styles.label}>{d.label}</Text>
            <Text style={styles.meta}>{d.pct}% · {d.behind} behind</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${d.pct}%`, backgroundColor: tone(d.pct) }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginBottom: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  label: { color: '#1E2927', fontSize: 12.5, fontWeight: '700' },
  meta: { color: '#6B7280', fontSize: 12 },
  track: { height: 10, backgroundColor: '#EEF2F0', borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
});