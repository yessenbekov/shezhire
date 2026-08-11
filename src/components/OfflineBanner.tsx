import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, View, TouchableOpacity } from 'react-native';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useTheme } from '../context/ThemeContext';
import { useT } from '../i18n';
import { clearFailed } from '../lib/offlineQueue';
import { notifyFailedCleared } from '../lib/network';

export default function OfflineBanner() {
  const { online, syncing, failedCount } = useNetworkStatus();
  const { C } = useTheme();
  const t = useT();
  const anim = useRef(new Animated.Value(online ? 0 : 1)).current;
  const failedAnim = useRef(new Animated.Value(failedCount > 0 ? 1 : 0)).current;

  const showStatusBar = !online || syncing;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: showStatusBar ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [showStatusBar]);

  useEffect(() => {
    Animated.timing(failedAnim, {
      toValue: failedCount > 0 ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [failedCount]);

  async function handleDismissFailed() {
    await clearFailed();
    notifyFailedCleared();
  }

  const bg = syncing ? C.gold : C.danger;
  const label = syncing ? t.offline_syncing : t.offline_banner;

  return (
    <View>
      <Animated.View style={[styles.bar, { backgroundColor: bg, maxHeight: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 36] }) }]}>
        <Text style={styles.text}>{label}</Text>
      </Animated.View>

      <Animated.View style={[styles.bar, styles.failedBar, { maxHeight: failedAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 36] }) }]}>
        <Text style={styles.failedText}>{failedCount} {t.offline_failed}</Text>
        <TouchableOpacity onPress={handleDismissFailed} style={styles.dismissBtn}>
          <Text style={styles.dismissText}>{t.offline_failedDismiss}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  text: { color: '#fff', fontSize: 13, fontWeight: '600' },
  failedBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, backgroundColor: '#8B4513' },
  failedText: { color: '#FFD580', fontSize: 13, fontWeight: '600' },
  dismissBtn: { paddingLeft: 12 },
  dismissText: { color: '#fff', fontSize: 13, fontWeight: '600' },
});
