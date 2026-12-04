import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function AlertBanner({ alerts = [] }) {
  if (!alerts.length) return null;

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>{alerts[0]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#FECACA' },
  text: { color: '#991B1B', fontWeight: '700' },
});
