import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// Today's care list: boarders with an active chronic condition on regular medication.
export default function MedRoundList({ items, onGive }) {
  if (!items.length) return <Text style={styles.empty}>No medication due today.</Text>;

  return items.map((m) => (
    <View key={m.id} style={[styles.card, m.done && styles.done]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{m.name} · {m.dorm}</Text>
        <Text style={styles.med}>{m.medicine}</Text>
        <Text style={styles.care}>{m.care}</Text>
      </View>
      <Pressable disabled={m.done} onPress={() => onGive(m)} hitSlop={8}>
        <MaterialCommunityIcons
          name={m.done ? 'check-circle' : 'checkbox-blank-circle-outline'}
          size={28}
          color={m.done ? '#0F6E56' : '#8F9A97'}
        />
      </Pressable>
    </View>
  ));
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  done: { opacity: 0.6 },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  med: { color: '#0F766E', fontSize: 13, fontWeight: '700', marginTop: 2 },
  care: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  empty: { color: '#6B7280', fontSize: 13 },
});