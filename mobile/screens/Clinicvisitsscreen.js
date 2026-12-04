import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, RADIUS } from '../theme/theme';
import { clinicVisits } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

const OUTCOME_TONE = {
  'Treated and Released': { bg: COLORS.greenTint, fg: COLORS.green },
  'Resting in Sick Bay': { bg: COLORS.tealTint, fg: COLORS.teal },
  'Sent Home': { bg: COLORS.amberTint, fg: COLORS.amber },
  Referred: { bg: COLORS.redTint, fg: COLORS.red },
  Admitted: { bg: COLORS.redTint, fg: COLORS.red },
};

export default function ClinicVisitsScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="Clinic Visit History" subtitle="Action 5 — sick bay visits" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {clinicVisits.length === 0 ? (
          <Text style={styles.empty}>You have no clinic visits recorded.</Text>
        ) : (
          [...clinicVisits]
            .sort((a, b) => b.visit_datetime.localeCompare(a.visit_datetime))
            .map((v) => {
              const tone = OUTCOME_TONE[v.outcome];
              return (
                <View key={v.visit_id} style={styles.card}>
                  <View style={styles.cardHeadRow}>
                    <Text style={styles.dateText}>{v.visit_datetime}</Text>
                    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.pillText, { color: tone.fg }]}>{v.outcome}</Text>
                    </View>
                  </View>
                  <Text style={styles.complaint}>{v.complaint}</Text>
                  {v.diagnosis ? <Text style={styles.metaLine}>Diagnosis: {v.diagnosis}</Text> : null}
                  {v.temperature ? <Text style={styles.metaLine}>Temperature: {v.temperature}°C</Text> : null}
                  <Text style={styles.metaLine}>Attended by {v.attended_by}</Text>
                </View>
              );
            })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingTop: 6, paddingBottom: 40 },
  empty: { fontSize: 13, color: COLORS.muted },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS, padding: 14, marginBottom: 10 },
  cardHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  dateText: { fontSize: 11.5, color: COLORS.muted, fontWeight: '600' },
  pill: { borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontSize: 10.5, fontWeight: '700' },
  complaint: { fontSize: 14, fontWeight: '700', color: COLORS.ink, marginTop: 6 },
  metaLine: { fontSize: 12, color: COLORS.muted, marginTop: 3 },
});