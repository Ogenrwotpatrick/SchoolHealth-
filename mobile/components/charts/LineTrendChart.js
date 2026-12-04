import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

export default function LineTrendChart({ data = [], color = '#3B82F6' }) {
  const safeData = Array.isArray(data) ? data : [];

  if (!safeData.length) {
    return (
      <View style={styles.card}>
        <Text style={styles.heading}>Health trend</Text>
        <Text style={styles.empty}>No data</Text>
      </View>
    );
  }

  const width = 300;
  const height = 160;
  const padding = { top: 18, right: 12, bottom: 24, left: 12 };
  const values = safeData.map((entry) => Number(entry.value || 0));
  const maxValue = Math.max(...values, 1);
  const minValue = Math.min(...values, 0);
  const range = maxValue - minValue || 1;
  const xStep = safeData.length > 1 ? (width - padding.left - padding.right) / (safeData.length - 1) : 0;

  const points = safeData.map((entry, index) => {
    const value = Number(entry.value || 0);
    const x = padding.left + (safeData.length === 1 ? (width - padding.left - padding.right) / 2 : xStep * index);
    const y = height - padding.bottom - ((value - minValue) / range) * (height - padding.top - padding.bottom);
    return { x, y, value, label: entry.label };
  });

  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${height - padding.bottom} Z`;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Health trend</Text>
      <Text style={styles.total}>{Math.max(...values, 0)}</Text>
      <Svg width="100%" height={160} viewBox={`0 0 ${width} ${height}`}>
        <Line x1={padding.left} y1={height - padding.bottom} x2={width - padding.right} y2={height - padding.bottom} stroke="#DDE7F3" strokeWidth={1} />
        <Path d={areaPath} fill={color} opacity={0.15} />
        <Path d={linePath} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <Circle key={`${point.label || 'point'}-${index}`} cx={point.x} cy={point.y} r={4} fill={color} />
        ))}
      </Svg>
      <View style={styles.labelsRow}>
        {safeData.map((entry, index) => (
          <Text key={`${entry.label || 'label'}-${index}`} style={styles.label}>{entry.label}</Text>
        ))}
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
    minWidth: 240,
    flex: 1,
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
    marginBottom: 2,
  },
  total: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  label: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  empty: {
    fontSize: 12,
    color: '#64748B',
    paddingVertical: 20,
    textAlign: 'center',
  },
});
