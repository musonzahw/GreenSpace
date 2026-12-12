import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from './ThemeContext';

const FloatingThemeToggle = ({ topbar }: { topbar?: boolean }) => {
  const { theme, toggleTheme } = useTheme();
  return (
    <TouchableOpacity
      style={topbar ? [styles.topbarBtn, { backgroundColor: 'transparent', marginLeft: 8 }] : styles.fab}
      onPress={toggleTheme}
      activeOpacity={0.8}
      accessibilityLabel="Toggle dark/light mode"
    >
      <MaterialCommunityIcons
        name={theme.mode === 'dark' ? 'white-balance-sunny' : 'moon-waning-crescent'}
        size={24}
        color={theme.mode === 'dark' ? '#FFD600' : '#fff'}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    backgroundColor: '#fff',
    borderRadius: 28,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    zIndex: 100,
  },
  topbarBtn: {
    padding: 6,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default FloatingThemeToggle;
