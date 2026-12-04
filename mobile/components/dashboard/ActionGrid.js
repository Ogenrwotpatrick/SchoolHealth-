import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ActionGrid({ actions = [], onPress }) {
  return (
    <View style={styles.grid}>
      {actions.map((action) => (
        <Pressable
          key={action.key || action.label}
          style={styles.item}
          onPress={() => onPress && onPress(action.route || action.key)}
        >
          <MaterialCommunityIcons name={action.icon || 'circle'} size={22} color="#0F6E56" />
          <Text style={styles.label}>{action.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: {
    width: '47%',
    backgroundColor: '#F4FBF8',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D9EDE5',
    marginBottom: 10,
  },
  label: { marginTop: 8, color: '#0F172A', fontWeight: '700', fontSize: 12 },
});
