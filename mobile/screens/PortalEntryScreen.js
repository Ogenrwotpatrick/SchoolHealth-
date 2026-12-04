import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CustomLogo from '../components/CustomLogo';

export default function PortalEntryScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.brand}>
          <CustomLogo />
          <Text style={styles.school}>ELITE SCHOOL</Text>
          <Text style={styles.title}>School Health Portal</Text>
          <Text style={styles.subtitle}>Choose your sign in portal</Text>
        </View>
        <Pressable style={styles.studentButton} onPress={() => navigation.navigate('StudentSignIn')}>
          <Text style={styles.buttonTitle}>Student portal</Text>
          <Text style={styles.buttonHint}>Sign in with your admission number</Text>
        </Pressable>
        <Pressable style={styles.staffButton} onPress={() => navigation.navigate('StaffSignIn')}>
          <Text style={styles.staffTitle}>Staff and admin portal</Text>
          <Text style={styles.staffHint}>For school health staff and administrators</Text>
        </Pressable>
        <Text style={styles.footer}>Secure access for the school community</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7F6' },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32, width: '100%', maxWidth: 560, alignSelf: 'center' },
  brand: { alignItems: 'center', marginBottom: 36 },
  school: { color: '#0F172A', fontSize: 25, fontWeight: '900', marginTop: 12, letterSpacing: 1 },
  title: { color: '#0F766E', fontSize: 17, fontWeight: '800', marginTop: 6 },
  subtitle: { color: '#5E6765', fontSize: 14, marginTop: 22 },
  studentButton: { backgroundColor: '#0F6E56', borderRadius: 14, padding: 20, marginBottom: 14 },
  buttonTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 17 },
  buttonHint: { color: '#E4F2ED', fontSize: 13, marginTop: 6 },
  staffButton: { backgroundColor: '#FFFFFF', borderColor: '#D4D9D7', borderWidth: 1, borderRadius: 14, padding: 20 },
  staffTitle: { color: '#164E42', fontWeight: '800', fontSize: 16 },
  staffHint: { color: '#5E6765', fontSize: 13, marginTop: 6 },
  footer: { color: '#6B7280', fontSize: 12, textAlign: 'center', marginTop: 28 },
});
