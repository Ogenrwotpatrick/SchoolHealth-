import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// This term vs previous term. Fewer visits = green, more = red.
export default function TermCompare({ current, previous }) {
  const change = previous ? Math.round(((current - previous) / previous) * 100) : 0;
  const up = change > 0;

  return (
    <View style={styles.box}>
      <View style={{ flex: 1 }}>
        <Text style={styles.big}>{current}</Text>
        <Text style={styles.sub}>visits this term · {previous} last term</Text>
      </View>
      <View style={[styles.pill, { backgroundColor: up ? '#FBEAE9' : '#E6F2EE' }]}>
        <MaterialCommunityIcons name={up ? 'arrow-up' : 'arrow-down'} size={16} color={up ? '#B91C1C' : '#0F6E56'} />
        <Text style={[styles.pct, { color: up ? '#B91C1C' : '#0F6E56' }]}>{Math.abs(change)}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 14 },
  big: { color: '#0F172A', fontSize: 26, fontWeight: '900' },
  sub: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  pct: { fontSize: 13, fontWeight: '800', marginLeft: 2 },
});