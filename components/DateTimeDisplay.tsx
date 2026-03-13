import React, { useEffect, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../ThemeContext';

interface DateTimeDisplayProps {
  textColor?: string;
}

const DateTimeDisplay: React.FC<DateTimeDisplayProps> = ({ textColor }) => {
  const [now, setNow] = useState(new Date());
  const { theme } = useTheme();

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const dateStr = now.toLocaleDateString();
  const timeStr = now.toLocaleTimeString();

  return (
    <View style={styles.container}>
      <Text style={[styles.text, { color: textColor || theme.text }]}>{dateStr} {timeStr}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  text: {
    fontSize: 15,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});

export default DateTimeDisplay;
