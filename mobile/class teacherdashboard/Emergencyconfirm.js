import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

// Gate before full emergency info. The server must write the access to audit_log.
export default function EmergencyConfirm({ learner, onCancel, onConfirm }) {
  return (
    <Modal visible={!!learner} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <Text style={styles.title}>Emergency access</Text>
          <Text style={styles.text}>
            Open health details for {learner?.name}? Use this only in a real emergency. Your access will be recorded.
          </Text>
          <View style={styles.row}>
            <Pressable style={[styles.btn, styles.cancel]} onPress={onCancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.go]} onPress={() => onConfirm(learner)}>
              <Text style={styles.goText}>Open</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 },
  box: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20 },
  title: { color: '#B91C1C', fontSize: 17, fontWeight: '900', marginBottom: 8 },
  text: { color: '#1E2927', fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  cancel: { backgroundColor: '#EEF2F0' },
  cancelText: { color: '#1E2927', fontWeight: '700' },
  go: { backgroundColor: '#B91C1C' },
  goText: { color: '#FFFFFF', fontWeight: '800' },
});