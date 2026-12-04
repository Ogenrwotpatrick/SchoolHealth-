import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const COLORS = { severe: '#B91C1C', chronic: '#B45309' };

// Class register. Flagged learners come first; tap a flag for care instructions.
export default function RegisterList({ learners, onCare, onSickBay, onEmergency }) {
  const sorted = [...learners].sort((a, b) => Number(!!b.flag) - Number(!!a.flag));

  return sorted.map((l) => {
    const flagType = l.flagType || (l.flag ? 'severe' : null);
    const borderColor = flagType ? COLORS[flagType] || '#B91C1C' : '#E3E8E6';
    const chipColor = flagType ? COLORS[flagType] || '#B91C1C' : '#0F6E56';

    return (
      <View key={l.id} style={[styles.row, l.flag && { borderColor }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{l.name}</Text>
          <Text style={styles.adm}>{l.adm}</Text>
          {l.flag ? (
            <Pressable onPress={() => onCare(l)} style={[styles.chip, { backgroundColor: chipColor }]}>
              <Text style={styles.chipText}>{l.label || 'Health flag'} · care steps</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={() => onSickBay(l)} hitSlop={8} style={styles.icon}>
          <MaterialCommunityIcons name="ambulance" size={22} color="#0F6E56" />
        </Pressable>
        <Pressable onPress={() => onEmergency(l)} hitSlop={8} style={styles.icon}>
          <MaterialCommunityIcons name="alert-octagon-outline" size={22} color="#B91C1C" />
        </Pressable>
      </View>
    );
  });
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  adm: { color: '#6B7280', fontSize: 11.5, marginTop: 1 },
  chip: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginTop: 6 },
  chipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  icon: { padding: 8 },
});