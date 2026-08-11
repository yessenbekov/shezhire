import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, View } from 'react-native';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useTheme } from '../context/ThemeContext';
import { useT } from '../i18n';

export default function OfflineBanner() {
  const { online, syncing } = useNetworkStatus();
  const { C } = useTheme();
  const t = useT();
  const anim = useRef(new Animated.Value(online ? 0 : 1)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: online && !syncing ? 0 : 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [online, syncing]);

  const bg = syncing ? C.gold : C.danger;
  const label = syncing ? t.offline_syncing : t.offline_banner;

  return (
    <Animated.View style={[styles.bar, { backgroundColor: bg, maxHeight: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 36] }) }]}>
      <Text style={styles.text}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  text: { color: '#fff', fontSize: 13, fontWeight: '600' },
});
