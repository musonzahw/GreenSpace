import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Platform, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../ThemeContext';

interface BottomNavBarProps {
  visible?: boolean;
  onIconPress?: (route: string) => void;
}

const NAV_ITEMS = [
  { name: 'Dashboard', icon: 'home', route: 'Dashboard' },
  { name: 'Events', icon: 'calendar', route: 'Events' },
  { name: 'Forum', icon: 'forum', route: 'Forum' },
  { name: 'GreenGuardian', icon: 'shield-half-full', route: 'GreenGuardian' },
  { name: 'News', icon: 'newspaper-variant-outline', route: 'News' },
  { name: 'Scans', icon: 'camera', route: 'Scans' },
  { name: 'Reports', icon: 'alert-circle', route: 'Reports' },
  { name: 'Profile', icon: 'account', route: 'Profile' },
];

const BottomNavBar: React.FC<BottomNavBarProps> = ({ visible = true, onIconPress }) => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  if (!visible) return null;

  // Split into rows of 3 (or 4 if needed)
  const chunkSize = 3;
  const navRows = [];
  for (let i = 0; i < NAV_ITEMS.length; i += chunkSize) {
    navRows.push(NAV_ITEMS.slice(i, i + chunkSize));
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.card, shadowColor: theme.primary }]}> 
      {navRows.map((row, rowIdx) => (
        <View key={rowIdx} style={styles.row}>
          {row.map((item, idx) => {
            const isActive = activeIndex === rowIdx * chunkSize + idx;
            return (
              <TouchableOpacity
                key={item.name}
                style={[styles.iconBtn, isActive && { backgroundColor: theme.primary + '22', borderRadius: 16 }]}
                onPress={() => {
                  setActiveIndex(rowIdx * chunkSize + idx);
                  if (onIconPress) onIconPress(item.route);
                  else navigation.navigate(item.route as never);
                }}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons name={item.icon as any} size={28} color={isActive ? theme.primary : theme.text + '99'} />
                <Text style={[styles.label, isActive && { color: theme.primary, fontWeight: 'bold' }]}>{item.name.replace(/([A-Z])/g, ' $1').trim()}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: Platform.OS === 'ios' ? 12 : 6,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    backgroundColor: '#fff',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 2,
  },
  iconBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 2,
    marginHorizontal: 2,
  },
  label: {
    fontSize: 13,
    marginTop: 2,
    color: '#888',
  },
});

export default BottomNavBar;
