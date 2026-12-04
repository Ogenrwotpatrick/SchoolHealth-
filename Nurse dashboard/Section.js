import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

// Titled block used for every list/chart on the dashboard.
export default function Section({ title, children }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  title: { color: '#0F172A', fontSize: 14, fontWeight: '800', marginBottom: 8 },
});