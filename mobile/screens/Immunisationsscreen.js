import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/theme';
import { immunisations, TODAY } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

export default function ImmunisationsScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="Immunisations" subtitle="Action 4 — history and overdue vaccines" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {immunisations.length === 0 ? (
          <Text style={styles.empty}>No immunisation records on file.</Text>
        ) : (
          immunisations.map((i) => {
            const overdue = !!i.next_due_date && i.next_due_date < TODAY;
            return (
              <View key={i.immunisation_id} style={styles.card}>
                <View style={styles.cardHeadRow}>
                  <Text style={styles.cardTitle}>{i.vaccine_name}</Text>
                  {i.dose_number ? <Text style={styles.doseTag}>Dose {i.dose_number}</Text> : null}
                </View>
                <Text style={styles.metaLine}>
                  Given {i.date_given ?? '—'}{i.administered_by ? ` · ${i.administered_by}` : ''}
                </Text>
                {i.next_due_date ? (
                  <View style={[styles.duePill, { backgroundColor: overdue ? COLORS.redTint : COLORS.tealTint }]}>
                    <MaterialCommunityIcons
                      name={overdue ? 'alert-circle-outline' : 'calendar-check-outline'}
                      size={14}
                      color={overdue ? COLORS.red : COLORS.teal}
                    />
                    <Text style={[styles.duePillText, { color: overdue ? COLORS.red : COLORS.teal }]}>
                      {overdue ? `Overdue since ${i.next_due_date}` : `Next due ${i.next_due_date}`}
                    </Text>
                  </View>
                ) : null}
                {i.certificate_path ? (
                  <TouchableOpacity
                    style={styles.certRow}
                    onPress={() => Linking.openURL(String(i.certificate_path)).catch(() => {})}
                  >
                    <MaterialCommunityIcons name="file-certificate-outline" size={16} color={COLORS.teal} />
                    <Text style={styles.certText}>View certificate</Text>
                  </TouchableOpacity>
                ) : null}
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
  cardHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.ink },
  doseTag: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  metaLine: { fontSize: 11.5, color: COLORS.muted, marginTop: 4 },
  duePill: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4, marginTop: 8 },
  duePillText: { fontSize: 11, fontWeight: '700' },
  certRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 9 },
  certText: { fontSize: 12, color: COLORS.teal, fontWeight: '600' },
});