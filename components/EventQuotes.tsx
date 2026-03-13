import React from 'react';
import { Text, View, StyleSheet } from 'react-native';

const eventQuotes = [
  "The best way to predict the future is to create it. – Peter Drucker",
  "Coming together is a beginning; keeping together is progress; working together is success. – Henry Ford",
  "Great things are done by a series of small things brought together. – Vincent Van Gogh",
  "Alone we can do so little; together we can do so much. – Helen Keller",
  "The future depends on what you do today. – Mahatma Gandhi",
  "Act as if what you do makes a difference. It does. – William James",
  "The only limit to our realization of tomorrow will be our doubts of today. – Franklin D. Roosevelt",
  "Success is the sum of small efforts, repeated day in and day out. – Robert Collier",
  "The power of community to create health is far greater than any physician, clinic or hospital. – Mark Hyman",
  "Small acts, when multiplied by millions of people, can transform the world. – Howard Zinn"
];

const EventQuotes: React.FC<{ index: number }> = ({ index }) => (
  <View style={styles.container}>
    <Text style={styles.quote}>
      {eventQuotes[index % eventQuotes.length]}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: 8,
    marginHorizontal: 16,
  },
  quote: {
    color: '#fff',
    fontStyle: 'italic',
    fontSize: 16,
    textAlign: 'center',
  },
});

export { eventQuotes };
export default EventQuotes;
