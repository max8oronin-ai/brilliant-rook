// Konfetti po wygranej — kolorowe paski spadające z góry ekranu (nie blokują dotyku).
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import Text from './TText';

const COLORS = ['#ffd34d', '#9b6cf0', '#4fd0ff', '#ff5fd2', '#5ee08a', '#ff8a3d', '#ffffff'];

export default function Confetti({ count = 70, duration = 3200 }) {
  const { width, height } = useWindowDimensions();
  const bits = useRef(
    Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      drift: (Math.random() - 0.5) * 160,
      delay: Math.random() * 700,
      spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
      w: 6 + Math.random() * 6,
      h: 10 + Math.random() * 10,
      color: COLORS[i % COLORS.length],
      round: Math.random() < 0.25,
      t: new Animated.Value(0),
    }))
  ).current;

  useEffect(() => {
    const anims = bits.map((b) =>
      Animated.timing(b.t, { toValue: 1, duration: duration - b.delay * 0.5, delay: b.delay, easing: Easing.in(Easing.quad), useNativeDriver: true })
    );
    Animated.parallel(anims).start();
    return () => anims.forEach((a) => a.stop());
  }, []);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bits.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: b.x,
            top: -30,
            width: b.w,
            height: b.round ? b.w : b.h,
            borderRadius: b.round ? b.w / 2 : 2,
            backgroundColor: b.color,
            opacity: b.t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: b.t.interpolate({ inputRange: [0, 1], outputRange: [0, height + 60] }) },
              { translateX: b.t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, b.drift, b.drift * 0.4] }) },
              { rotate: b.t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${b.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

// Napis „SZACH-MAT!” wjeżdżający powiększeniem nad planszą (zwolnione tempo przed oknem wyniku).
export function MateBanner({ text = 'SZACH-MAT!', color = '#ffd34d' }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
  }, []);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View
        style={{
          backgroundColor: 'rgba(15,10,25,0.82)',
          paddingHorizontal: 26,
          paddingVertical: 12,
          borderRadius: 16,
          borderWidth: 2,
          borderColor: color,
          opacity: t,
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '-3deg'] }) }],
        }}
      >
        <Text style={{ color, fontSize: 40, fontWeight: '900', letterSpacing: 2 }}>{text}</Text>
      </Animated.View>
    </View>
  );
}
