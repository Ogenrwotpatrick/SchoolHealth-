import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View, StatusBar, TouchableWithoutFeedback, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GoldenGrillLogo from '../components/GoldenGrillLogo';

export default function LoadingScreen({ navigation }) {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const [dots, setDots] = useState('');
  const [isTapped, setIsTapped] = useState(false);

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start(() => {
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.03, duration: 180, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    });

    const dotTimer = setInterval(() => {
      setDots((current) => (current.length >= 3 ? '' : current + '.'));
    }, 400);

    return () => clearInterval(dotTimer);
  }, []);

  const continueToPortal = () => {
    if (!navigation) return;
    if (navigation.replace) {
      navigation.replace('PortalEntry');
      return;
    }
    if (navigation.navigate) navigation.navigate('PortalEntry');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <TouchableWithoutFeedback onPress={() => {
        if (isTapped) return;
        setIsTapped(true);
        continueToPortal();
      }}>
        <View style={styles.center}>
          <Animated.View style={[styles.logoContainer, { opacity: fade, transform: [{ scale }] }]}>
            <GoldenGrillLogo />
          </Animated.View>

          <Animated.Text style={[styles.loadingText, { opacity: fade }]}>Tap to continue{dots}</Animated.Text>
          {isTapped && (
            <ActivityIndicator style={{ marginTop: 10 }} size="small" color="#0F6E56" />
          )}
        </View>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 160,
    height: 160,
    marginBottom: 18,
  },
  loadingText: {
    fontSize: 16,
    color: '#0F6E56',
    letterSpacing: 0.2,
  },
});

