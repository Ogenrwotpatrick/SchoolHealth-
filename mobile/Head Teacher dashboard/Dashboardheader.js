import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getTimeGreeting } from '../utils/greeting';

// Generic header for any role: pass the role label.
export default function DashboardHeader({ name, role, lastLogin, onLogout }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.hello}>{getTimeGreeting(name, role)}</Text>
        <Text style={styles.sub}>{role} · Last login {lastLogin}</Text>
      </View>
      <Pressable onPress={onLogout} hitSlop={10} style={styles.btn}>
        <MaterialCommunityIcons name="logout" size={22} color="#0F6E56" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  hello: { color: '#0F172A', fontSize: 20, fontWeight: '900' },
  sub: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  btn: { backgroundColor: '#E6F2EE', borderRadius: 20, padding: 10 },
});