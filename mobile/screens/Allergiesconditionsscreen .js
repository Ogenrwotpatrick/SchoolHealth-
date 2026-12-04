import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, RADIUS } from '../theme/theme';
import { allergies, chronicConditions } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

const SEVERITY_TONE = {
  Severe: { bg: COLORS.redTint, fg: COLORS.red },
  Moderate: { bg: COLORS.amberTint, fg: COLORS.amber },
  Mild: { bg: '#EEF0EF', fg: COLORS.muted },
};

export default function AllergiesConditionsScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader
        title="Allergies & Conditions"
        subtitle="Actions 2 & 3 — severity, reactions, care instructions"
        navigation={navigation}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionLabel}>Allergies</Text>
        {allergies.length === 0 ? (
          <Text style={styles.empty}>No allergies recorded.</Text>
        ) : (
          allergies.map((a) => {
            const tone = SEVERITY_TONE[a.severity];
            return (
              <View key={a.allergy_id} style={styles.card}>
                <View style={styles.cardHeadRow}>
                  <Text style={styles.cardTitle}>{a.allergen}</Text>
                  <View style={[styles.pill, { backgroundColor: tone.bg }]}>
                    <Text style={[styles.pillText, { color: tone.fg }]}>{a.severity}</Text>
                  </View>
                </View>
                <Text style={styles.metaLine}>{a.allergy_type} allergy</Text>
                {a.reaction ? <Text style={styles.bodyLine}>Reaction: {a.reaction}</Text> : null}
                {a.emergency_action ? (
                  <Text style={styles.bodyLine}>What to do: {a.emergency_action}</Text>
                ) : null}
              </View>
            );
          })
        )}

        <Text style={[styles.sectionLabel, { marginTop: 22 }]}>Chronic conditions</Text>
        {chronicConditions.length === 0 ? (
          <Text style={styles.empty}>No chronic conditions recorded.</Text>
        ) : (
          chronicConditions.map((c) => (
            <View key={c.condition_id} style={styles.card}>
              <View style={styles.cardHeadRow}>
                <Text style={styles.cardTitle}>{c.condition_name}</Text>
                <View style={[styles.pill, { backgroundColor: c.is_active ? COLORS.amberTint : '#EEF0EF' }]}>
                  <Text style={[styles.pillText, { color: c.is_active ? COLORS.amber : COLORS.muted }]}>
                    {c.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
              {c.diagnosed_date ? <Text style={styles.metaLine}>Diagnosed {c.diagnosed_date}</Text> : null}
              {c.regular_medication ? <Text style={styles.bodyLine}>Medication: {c.regular_medication}</Text> : null}
              {c.care_instructions ? <Text style={styles.bodyLine}>Care: {c.care_instructions}</Text> : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingTop: 6, paddingBottom: 40 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 },
  empty: { fontSize: 13, color: COLORS.muted, marginBottom: 6 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS, padding: 14, marginBottom: 10 },
  cardHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.ink },
  pill: { borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontSize: 11, fontWeight: '700' },
  metaLine: { fontSize: 11.5, color: COLORS.muted, marginTop: 4 },
  bodyLine: { fontSize: 12.5, color: COLORS.ink, marginTop: 6, lineHeight: 17 },
});