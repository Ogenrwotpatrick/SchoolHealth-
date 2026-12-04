import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function ClassSummary({ className, total, flagged }) {
  return (
    <View style={styles.box}>
      <Text style={styles.cls}>{className}</Text>
      <Text style={styles.meta}>{total} learners · {flagged} with health flags</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#0F6E56', borderRadius: 12, padding: 16, marginBottom: 16 },
  cls: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  meta: { color: '#CDE7DF', fontSize: 12.5, marginTop: 4 },
});