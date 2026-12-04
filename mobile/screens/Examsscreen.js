import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, RADIUS } from '../theme/theme';
import { medicalExaminations } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

export default function ExamsScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader
        title="Medical Examinations"
        subtitle="Action 7 — screening, dental, eye, hearing, deworming"
        navigation={navigation}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {medicalExaminations.length === 0 ? (
          <Text style={styles.empty}>No examination records on file.</Text>
        ) : (
          medicalExaminations.map((e) => (
            <View key={e.exam_id} style={styles.card}>
              <View style={styles.cardHeadRow}>
                <Text style={styles.cardTitle}>{e.exam_type}</Text>
                <Text style={styles.dateText}>{e.exam_date}</Text>
              </View>
              {e.findings ? <Text style={styles.bodyLine}>Findings: {e.findings}</Text> : null}
              {e.recommendation ? <Text style={styles.bodyLine}>Recommendation: {e.recommendation}</Text> : null}
              {e.examiner ? <Text style={styles.metaLine}>Examiner: {e.examiner}</Text> : null}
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
  empty: { fontSize: 13, color: COLORS.muted },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS, padding: 14, marginBottom: 10 },
  cardHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.ink },
  dateText: { fontSize: 11.5, color: COLORS.muted, fontWeight: '600' },
  bodyLine: { fontSize: 12.5, color: COLORS.ink, marginTop: 6, lineHeight: 17 },
  metaLine: { fontSize: 11.5, color: COLORS.muted, marginTop: 6 },
});