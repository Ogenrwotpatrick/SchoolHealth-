import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

// Learners currently resting. "Close stay" opens the outcome update (action 9).
export default function SickBayList({ items, onClose }) {
  if (!items.length) return <Text style={styles.empty}>Sick bay is empty.</Text>;

  return items.map((p) => (
    <View key={p.id} style={[styles.card, p.severe && styles.severe]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{p.name} · {p.cls}</Text>
        <Text style={styles.meta}>{p.complaint} · since {p.since}</Text>
        {p.severe ? <Text style={styles.flag}>SEVERE ALLERGY</Text> : null}
      </View>
      <Pressable style={styles.btn} onPress={() => onClose(p)}>
        <Text style={styles.btnText}>Close stay</Text>
      </Pressable>
    </View>
  ));
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  severe: { borderColor: '#B91C1C' },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  meta: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  flag: { color: '#B91C1C', fontSize: 11, fontWeight: '900', marginTop: 4 },
  btn: { backgroundColor: '#0F6E56', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  empty: { color: '#6B7280', fontSize: 13 },
});