import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing, StyleSheet } from 'react-native';

const DOTS = 5;
const DOT_SIZE = 5;
const DOT_SPACING = 7;
const ANIMATION_DURATION = 900;

export default function FacebookIndicator({ color = '#1877f3', style }: { color?: string; style?: any }) {
  const animations = useRef([...Array(DOTS)].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const animate = (i: number) => {
      Animated.sequence([
        Animated.timing(animations[i], {
          toValue: 1,
          duration: ANIMATION_DURATION / 2,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        }),
        Animated.timing(animations[i], {
          toValue: 0,
          duration: ANIMATION_DURATION / 2,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.ease),
        })
      ]).start(() => animate(i));
    };
    animations.forEach((_, i) => {
      setTimeout(() => animate(i), (ANIMATION_DURATION / DOTS) * i);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[styles.container, style]}>
      {animations.map((anim, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            {
              backgroundColor: color,
              opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
              transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }],
              marginLeft: i === 0 ? 0 : DOT_SPACING,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 16,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: '#1877f3',
  },
});
