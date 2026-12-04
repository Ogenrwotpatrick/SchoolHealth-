import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ActionGrid({ actions, onPress }) {
  return (
    <View style={styles.grid}>
      {actions.map((a) => (
        <Pressable key={a.key} style={styles.tile} onPress={() => onPress(a.route)}>
          <View style={styles.icon}>
            <MaterialCommunityIcons name={a.icon} size={24} color="#0F6E56" />
          </View>
          <Text style={styles.label} numberOfLines={2}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  tile: { width: '31%', backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E3E8E6', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6 },
  icon: { backgroundColor: '#E6F2EE', borderRadius: 22, padding: 10 },
  label: { color: '#1E2927', fontSize: 11.5, fontWeight: '700', marginTop: 8, textAlign: 'center' },
});