import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

// View stock levels and ask the nurse to reorder (the matron cannot edit stock).
export default function LowStockList({ items, onRequest }) {
  if (!items.length) return <Text style={styles.ok}>Stock levels are fine.</Text>;

  return items.map((m) => (
    <View key={m.id} style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{m.name}</Text>
        <Text style={styles.meta}>{m.qty} left · reorder at {m.reorder}</Text>
      </View>
      <Pressable style={styles.btn} onPress={() => onRequest(m)}>
        <Text style={styles.btnText}>Ask nurse</Text>
      </Pressable>
    </View>
  ));
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12, marginBottom: 8 },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  meta: { color: '#B45309', fontSize: 12, fontWeight: '600', marginTop: 2 },
  btn: { borderColor: '#0F6E56', borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  btnText: { color: '#0F6E56', fontSize: 12, fontWeight: '700' },
  ok: { color: '#0F6E56', fontSize: 13, fontWeight: '600' },
});