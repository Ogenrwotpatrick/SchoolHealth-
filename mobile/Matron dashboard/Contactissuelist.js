import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

// Learners with no emergency contact. They cannot be cleared to board or travel.
export default function ContactIssueList({ items, onAdd }) {
  if (!items.length) return <Text style={styles.ok}>Every boarder has an emergency contact.</Text>;

  return items.map((l) => (
    <View key={l.id} style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{l.name} · {l.dorm}</Text>
        <Text style={styles.flag}>NOT CLEARED TO TRAVEL</Text>
      </View>
      <Pressable style={styles.btn} onPress={() => onAdd(l)}>
        <Text style={styles.btnText}>Add contact</Text>
      </Pressable>
    </View>
  ));
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#B91C1C', padding: 12, marginBottom: 8 },
  name: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  flag: { color: '#B91C1C', fontSize: 11, fontWeight: '900', marginTop: 3 },
  btn: { backgroundColor: '#0F6E56', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  ok: { color: '#0F6E56', fontSize: 13, fontWeight: '600' },
});