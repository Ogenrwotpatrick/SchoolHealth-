import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

// Parent messages: acknowledged vs still waiting.
export default function NotificationTracker({ sent, acknowledged }) {
  const pending = sent - acknowledged;
  const pct = sent ? Math.round((acknowledged / sent) * 100) : 0;

  return (
    <View style={styles.box}>
      <View style={styles.top}>
        <Text style={styles.big}>{pct}%</Text>
        <Text style={styles.sub}>acknowledged · {pending} pending of {sent}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 14 },
  top: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  big: { color: '#0F172A', fontSize: 24, fontWeight: '900', marginRight: 8 },
  sub: { color: '#6B7280', fontSize: 12, flex: 1 },
  track: { height: 10, backgroundColor: '#FBEAE9', borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#0F6E56', borderRadius: 5 },
});