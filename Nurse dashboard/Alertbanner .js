import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function AlertBanner({ alerts }) {
  if (!alerts.length) return null;

  return (
    <View style={styles.box}>
      {alerts.map((a) => (
        <View key={a} style={styles.row}>
          <MaterialCommunityIcons name="alert-outline" size={16} color="#B91C1C" />
          <Text style={styles.text}>{a}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FBEAE9', borderColor: '#F3C6C3', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', marginVertical: 2 },
  text: { color: '#B91C1C', fontSize: 12.5, fontWeight: '600', marginLeft: 8, flex: 1 },
});