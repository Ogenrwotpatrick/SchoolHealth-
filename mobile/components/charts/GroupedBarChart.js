import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

export default function GroupedBarChart({ data = [], primaryColor = '#14B8A6', secondaryColor = '#F59E0B' }) {
  const safeData = Array.isArray(data) ? data : [];

  if (!safeData.length) {
    return (
      <View style={styles.card}>
        <Text style={styles.heading}>Care activity</Text>
        <Text style={styles.empty}>No data</Text>
      </View>
    );
  }

  const width = 300;
  const height = 170;
  const padding = { top: 14, right: 12, bottom: 26, left: 12 };
  const values = safeData.flatMap((entry) => [Number(entry.primary || 0), Number(entry.secondary || 0)]);
  const maxValue = Math.max(...values, 1);
  const innerWidth = width - padding.left - padding.right;
  const groupWidth = innerWidth / safeData.length;
  const barWidth = Math.min(18, groupWidth * 0.26);

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Care activity</Text>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: primaryColor }]} />
          <Text style={styles.legendText}>This week</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: secondaryColor }]} />
          <Text style={styles.legendText}>Last week</Text>
        </View>
      </View>

      <Svg width="100%" height={170} viewBox={`0 0 ${width} ${height}`}>
        {safeData.map((entry, index) => {
          const primaryHeight = (Number(entry.primary || 0) / maxValue) * (height - padding.top - padding.bottom);
          const secondaryHeight = (Number(entry.secondary || 0) / maxValue) * (height - padding.top - padding.bottom);
          const xStart = padding.left + index * groupWidth + groupWidth * 0.22;
          const primaryY = height - padding.bottom - primaryHeight;
          const secondaryY = height - padding.bottom - secondaryHeight;

          return (
            <React.Fragment key={`${entry.label || 'group'}-${index}`}>
              <Rect x={xStart} y={primaryY} width={barWidth} height={primaryHeight} rx={6} fill={primaryColor} />
              <Rect x={xStart + barWidth + 6} y={secondaryY} width={barWidth} height={secondaryHeight} rx={6} fill={secondaryColor} />
            </React.Fragment>
          );
        })}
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
    marginBottom: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 12,
    marginBottom: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  legendText: {
    fontSize: 10,
    color: '#475569',
    fontWeight: '600',
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  label: {
    flex: 1,
    textAlign: 'center',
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
