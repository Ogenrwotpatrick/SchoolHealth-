import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

export default function PieChart({ data = [] }) {
  if (!data.length) {
    return (
      <View style={styles.card}>
        <Text style={styles.heading}>Student status</Text>
        <Text style={styles.empty}>No data</Text>
      </View>
    );
  }

  const total = data.reduce((sum, item) => sum + Math.max(Number(item.value || 0), 0), 0) || 1;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Student status</Text>
      <View style={styles.content}>
        <Svg width={140} height={140} viewBox="0 0 140 140">
          <Circle cx="70" cy="70" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="18" />
          {data.map((item, index) => {
            const ratio = Math.max(Number(item.value || 0), 0) / total;
            const dash = Math.max(ratio * circumference, 0.5);
            const dashOffset = -offset;
            offset += dash;

            return (
              <Circle
                key={`${item.label || 'segment'}-${index}`}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={item.color || '#3B82F6'}
                strokeWidth="18"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                transform="rotate(-90 70 70)"
              />
            );
          })}
        </Svg>

        <View style={styles.legend}>
          {data.map((item, index) => (
            <View key={`${item.label || 'legend'}-${index}`} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: item.color || '#3B82F6' }]} />
              <Text style={styles.legendText}>{item.label}</Text>
            </View>
          ))}
        </View>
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
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  legend: {
    flex: 1,
    gap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  legendText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  empty: {
    fontSize: 12,
    color: '#64748B',
    paddingVertical: 20,
    textAlign: 'center',
  },
});
