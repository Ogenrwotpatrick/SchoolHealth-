import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function Section({ title, children }) {
  return (
    <View style={styles.section}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 18, marginBottom: 12 },
  title: { color: '#0F172A', fontSize: 16, fontWeight: '800', marginBottom: 10 },
});
