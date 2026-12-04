import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/theme';
import { referrals } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

export default function ReferralsScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="Referrals" subtitle="Action 6 — hospital referrals & outcomes" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {referrals.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="ambulance" size={30} color={COLORS.border} />
            <Text style={styles.empty}>No hospital referrals on file.</Text>
          </View>
        ) : (
          referrals.map((r) => (
            <View key={r.referral_id} style={styles.card}>
              <Text style={styles.cardTitle}>{r.facility_name}</Text>
              <Text style={styles.metaLine}>{r.referral_date}</Text>
              <Text style={styles.bodyLine}>Reason: {r.reason}</Text>
              {r.escorted_by ? <Text style={styles.bodyLine}>Escorted by: {r.escorted_by}</Text> : null}
              <View style={[styles.pill, { backgroundColor: r.feedback ? COLORS.greenTint : COLORS.amberTint }]}>
                <Text style={[styles.pillText, { color: r.feedback ? COLORS.green : COLORS.amber }]}>
                  {r.feedback ? 'Feedback received' : 'Pending feedback'}
                </Text>
              </View>
              {r.feedback ? <Text style={styles.bodyLine}>{r.feedback}</Text> : null}
              {r.return_date ? <Text style={styles.metaLine}>Returned to school: {r.return_date}</Text> : null}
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
  emptyState: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  empty: { fontSize: 13, color: COLORS.muted },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS, padding: 14, marginBottom: 10 },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.ink },
  metaLine: { fontSize: 11.5, color: COLORS.muted, marginTop: 3 },
  bodyLine: { fontSize: 12.5, color: COLORS.ink, marginTop: 6, lineHeight: 17 },
  pill: { alignSelf: 'flex-start', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3, marginTop: 8 },
  pillText: { fontSize: 11, fontWeight: '700' },
});