import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function DevSettings({ navigation }) {
  const [host, setHost] = useState('');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('apiHost').then((v) => { if (v) setHost(v); });
  }, []);

  const save = async () => {
    const trimmed = host.trim();
    if (!trimmed) {
      await AsyncStorage.removeItem('apiHost');
      Alert.alert('Saved', 'Cleared API host override; using default resolution.');
      return;
    }
    await AsyncStorage.setItem('apiHost', trimmed);
    Alert.alert('Saved', `API host override saved: ${trimmed}`);
  };

  const normalizeHost = (value) => {
    const trimmed = (value || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed.replace(/\/+$/, '');
    return `http://${trimmed.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  };

  const test = async () => {
    const base = normalizeHost(host);
    if (!base) {
      Alert.alert('Missing host', 'Enter a host like 10.160.1.64:8084 or http://10.160.1.64:8084');
      return;
    }

    setTesting(true);
    try {
      const r = await fetch(`${base}/health`, { method: 'GET' });
      const ok = r.ok;
      Alert.alert('Test result', ok ? 'Server reachable (200 OK)' : `Server responded: ${r.status}`);
    } catch (err) {
      Alert.alert('Test failed', String(err.message || err));
    } finally {
      setTesting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Developer Settings</Text>
      <Text style={styles.label}>API host override (host:port or http://host:port)</Text>
      <TextInput value={host} onChangeText={setHost} placeholder="10.160.1.64:8084" style={styles.input} autoCapitalize="none" />

      <View style={styles.buttons}>
        <TouchableOpacity style={styles.btn} onPress={save}>
          <Text style={styles.btnText}>Save</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnAlt]} onPress={test} disabled={testing}>
          <Text style={[styles.btnText, styles.btnAltText]}>{testing ? 'Testing…' : 'Test connection'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.back} onPress={() => {
        if (navigation.canGoBack()) navigation.goBack();
        else navigation.navigate('StudentSignIn');
      }}>
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, backgroundColor: '#F6FBFB' },
  title: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  label: { color: '#47585b', marginBottom: 6 },
  input: { backgroundColor: '#fff', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#e6efee' },
  buttons: { flexDirection: 'row', marginTop: 12 },
  btn: { backgroundColor: '#0f6e56', padding: 10, borderRadius: 8, marginRight: 8 },
  btnText: { color: '#fff', fontWeight: '700' },
  btnAlt: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#0f6e56' },
  btnAltText: { color: '#0f6e56' },
  back: { marginTop: 18 },
  backText: { color: '#6b7f86' },
});
