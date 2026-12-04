import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function BubbleChart({ data = [] }) {
  if (!data.length) {
    return (
      <View style={styles.card}>
        <Text style={styles.heading}>Student groups</Text>
        <Text style={styles.empty}>No data</Text>
      </View>
    );
  }

  const maxSize = Math.max(...data.map((item) => Number(item.size || 30)), 1);

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Student groups</Text>
      <View style={styles.bubbleWrap}>
        {data.map((item, index) => {
          const size = Math.max(30, Number(item.size || 30));
          const opacity = 0.82;

          return (
            <View key={`${item.label || 'bubble'}-${index}`} style={styles.bubbleItem}>
              <View style={[styles.bubble, { width: size, height: size, backgroundColor: item.color || '#3B82F6', opacity }, { transform: [{ scale: Math.min(1.5, size / maxSize + 0.2) }] }]}>
                <Text style={styles.bubbleValue}>{Number(item.value || 0)}</Text>
              </View>
              <Text style={styles.label}>{item.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    minHeight: 200,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  heading: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  bubbleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  bubbleItem: {
    alignItems: 'center',
    width: '30%',
    minHeight: 80,
    justifyContent: 'flex-end',
  },
  bubble: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  bubbleValue: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  label: {
    marginTop: 8,
    color: '#475569',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  empty: {
    fontSize: 12,
    color: '#64748B',
    paddingVertical: 20,
    textAlign: 'center',
  },
});
