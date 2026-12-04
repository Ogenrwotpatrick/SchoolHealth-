import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/theme';
import { parentNotifications } from '../../data/studentMockData';
import ScreenHeader from './Screenheader';

export default function NotificationsScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader
        title="Parent Notifications"
        subtitle="Action 8 — messages sent about you"
        navigation={navigation}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {parentNotifications.length === 0 ? (
          <Text style={styles.empty}>No notifications have been sent to your parent/guardian.</Text>
        ) : (
          [...parentNotifications]
            .sort((a, b) => b.sent_at.localeCompare(a.sent_at))
            .map((n) => (
              <View key={n.notification_id} style={styles.card}>
                <View style={styles.cardHeadRow}>
                  <Text style={styles.dateText}>{n.sent_at}</Text>
                  <View
                    style={[
                      styles.pill,
                      { backgroundColor: n.acknowledged ? COLORS.greenTint : COLORS.amberTint },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={n.acknowledged ? 'check-circle-outline' : 'clock-outline'}
                      size={12}
                      color={n.acknowledged ? COLORS.green : COLORS.amber}
                    />
                    <Text style={[styles.pillText, { color: n.acknowledged ? COLORS.green : COLORS.amber }]}>
                      {n.acknowledged ? 'Acknowledged' : 'Pending'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.metaLine}>Sent to {n.contact_used}</Text>
                <Text style={styles.bodyLine}>{n.message}</Text>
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
  dateText: { fontSize: 11.5, color: COLORS.muted, fontWeight: '600' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3 },
  pillText: { fontSize: 10.5, fontWeight: '700' },
  metaLine: { fontSize: 11.5, color: COLORS.muted, marginTop: 6 },
  bodyLine: { fontSize: 12.5, color: COLORS.ink, marginTop: 6, lineHeight: 17 },
});