import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

// Bottom sheet with care instructions only (what to do), never the diagnosis or history.
export default function CareSheet({ learner, onClose }) {
  return (
    <Modal visible={!!learner} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{learner?.name}</Text>
          <Text style={styles.flag}>{learner?.label}</Text>
          <Text style={styles.care}>{learner?.care}</Text>
          <Pressable style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>Got it</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 22 },
  title: { color: '#0F172A', fontSize: 18, fontWeight: '900' },
  flag: { color: '#B91C1C', fontSize: 12, fontWeight: '800', marginTop: 2, marginBottom: 12 },
  care: { color: '#1E2927', fontSize: 15, lineHeight: 22 },
  btn: { backgroundColor: '#0F6E56', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});