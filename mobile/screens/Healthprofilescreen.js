import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, RADIUS } from '../theme/theme';
import { healthProfile } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function HealthProfileScreen({ navigation }) {
  const p = healthProfile;
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="Health Profile" subtitle="Action 1 — view own health profile" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Row label="Blood group" value={p.blood_group ?? '—'} />
          <Row label="Height" value={p.height_cm ? `${p.height_cm} cm` : '—'} />
          <Row label="Weight" value={p.weight_kg ? `${p.weight_kg} kg` : '—'} />
          <Row label="Chronic condition on file" value={p.has_chronic_condition ? 'Yes' : 'No'} />
          <Row label="Special needs" value={p.special_needs ?? '—'} />
          <Row label="Insurance provider" value={p.insurance_provider ?? '—'} />
          <Row label="Last reviewed" value={p.last_review_date ?? '—'} />
        </View>
        <Text style={styles.footnote}>
          To update any of these details, see the school nurse or matron — this screen is read-only for students.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingTop: 6, paddingBottom: 40 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS + 2, padding: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F0F2F1' },
  rowLabel: { fontSize: 13, color: COLORS.muted },
  rowValue: { fontSize: 13.5, color: COLORS.ink, fontWeight: '600', maxWidth: '55%', textAlign: 'right' },
  footnote: { fontSize: 11.5, color: COLORS.muted, textAlign: 'center', marginTop: 16, lineHeight: 16, paddingHorizontal: 10 },
});