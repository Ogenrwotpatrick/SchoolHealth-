import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function NoticeList({ items }) {
  if (!items.length) return <Text style={styles.empty}>No notices for your class.</Text>;

  return (
    <View style={styles.box}>
      {items.map((n) => (
        <View key={n.id} style={styles.row}>
          <MaterialCommunityIcons name={n.icon} size={18} color="#0F766E" />
          <Text style={styles.text}>{n.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  text: { color: '#1E2927', fontSize: 13, marginLeft: 10, flex: 1 },
  empty: { color: '#6B7280', fontSize: 13 },
});