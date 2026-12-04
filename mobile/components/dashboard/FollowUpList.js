import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function FollowUpList({ items = [] }) {
  return (
    <View style={styles.box}>
      {items.map((f) => (
        <View key={f.id} style={styles.row}>
          <MaterialCommunityIcons name={f.icon} size={18} color="#0F766E" />
          <Text style={styles.text}>{f.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E3E8E6', padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  text: { color: '#1E2927', fontSize: 13, marginLeft: 10, flex: 1 },
});
