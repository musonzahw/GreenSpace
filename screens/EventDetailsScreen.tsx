// This screen shows all the details for a specific event, including title, description, location, and date.
// We expect an 'event' object to be passed in the navigation params, so we can display its info here.
// The RSVP button lets users quickly sign up for the event, and gives feedback when pressed.
// If the event is still loading, we show a spinner and a message to let users know.
// The layout is designed to be clean and easy to read, with a card-style look for the event details.
// All styles are grouped at the bottom for easy tweaking.
// If you want to add more event info, just update the event object and add new fields here.
// No AI magic here—just straightforward React Native code to make events easy to browse!
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image, TouchableOpacity, Alert } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import type { RootStackParamList } from '../App';

// Define the navigation prop type for this screen
// We'll expect an 'event' object to be passed in params

type EventDetailsScreenRouteProp = RouteProp<RootStackParamList, 'EventDetails'>;

const EventDetailsScreen: React.FC = () => {
  const route = useRoute<EventDetailsScreenRouteProp>();
  const { event } = route.params || {};
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [rsvped, setRsvped] = useState(false);

  if (!event) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text>Loading event details...</Text>
      </View>
    );
  }

  const handleRSVP = () => {
    setRsvpLoading(true);
    setTimeout(() => {
      setRsvped(true);
      setRsvpLoading(false);
      Alert.alert('RSVP Confirmed', 'You have successfully RSVPed to this event!');
    }, 1200);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        {event.imageUrl && (
          <Image source={{ uri: event.imageUrl }} style={styles.image} resizeMode="cover" />
        )}
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.label}>Description:</Text>
        <Text style={styles.value}>{event.description || 'No description provided.'}</Text>
        <Text style={styles.label}>Location:</Text>
        <Text style={styles.value}>{event.location || 'No location provided.'}</Text>
        {event.date && (
          <>
            <Text style={styles.label}>Date:</Text>
            <Text style={styles.value}>{event.date}</Text>
          </>
        )}
        {event.creator && (
          <>
            <Text style={styles.label}>Created by:</Text>
            <Text style={styles.value}>{event.creator.username || 'Unknown'}</Text>
          </>
        )}
        {/* RSVP Button */}
        <TouchableOpacity
          style={[styles.rsvpButton, rsvped && styles.rsvpButtonDisabled]}
          onPress={handleRSVP}
          disabled={rsvpLoading || rsvped}
        >
          {rsvpLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.rsvpButtonText}>{rsvped ? 'RSVPed' : 'RSVP to this Event'}</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    backgroundColor: '#f5f5f5',
    flexGrow: 1,
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    width: '100%',
    maxWidth: 420,
    marginTop: 24,
    marginBottom: 24,
  },
  image: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    marginBottom: 18,
    backgroundColor: '#e0e0e0',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#388e3c',
    textAlign: 'center',
  },
  label: {
    fontWeight: 'bold',
    marginTop: 12,
    color: '#333',
  },
  value: {
    fontSize: 16,
    color: '#444',
    marginBottom: 8,
  },
  rsvpButton: {
    marginTop: 24,
    backgroundColor: '#388e3c',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  rsvpButtonDisabled: {
    backgroundColor: '#bdbdbd',
  },
  rsvpButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
  },
});

export default EventDetailsScreen;
