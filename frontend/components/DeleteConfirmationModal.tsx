import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import LottieView from 'lottie-react-native';

interface DeleteConfirmationModalProps {
  visible: boolean;
  onDelete: () => void;
  onCancel: () => void;
  title?: string;
  warningText?: string;
  deleteText?: string;
  cancelText?: string;
  lottieSource?: any; // require('../assets/DELETE.json') or custom
  isDarkMode?: boolean;
}

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  visible,
  onDelete,
  onCancel,
  title = 'Delete Item',
  warningText = 'Are you sure you want to delete this item? This action cannot be undone.',
  deleteText = 'Delete',
  cancelText = 'Cancel',
  lottieSource,
  isDarkMode = false,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: isDarkMode ? '#232323' : '#fff' }]}>  
          <LottieView
            source={lottieSource || require('../assets/DELETE.json')}
            autoPlay
            loop={false}
            style={{ width: 120, height: 120, marginTop: 24, marginBottom: 0, alignSelf: 'center' }}
          />
          <Text style={[styles.title, { color: isDarkMode ? '#fff' : '#222' }]}>{title}</Text>
          <Text style={[styles.warning, { color: isDarkMode ? '#fff' : '#222' }]}>{warningText}</Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity style={[styles.deleteButton, { backgroundColor: '#e53935' }]} onPress={onDelete}>
              <Text style={styles.deleteText}>{deleteText}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.cancelButton, { backgroundColor: isDarkMode ? '#444' : '#eee' }]} onPress={onCancel}>
              <Text style={[styles.cancelText, { color: isDarkMode ? '#fff' : '#222' }]}>{cancelText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    borderRadius: 28,
    padding: 0,
    alignItems: 'center',
    width: 340,
    maxWidth: '94%',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 10,
    overflow: 'hidden',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 6,
    textAlign: 'center',
  },
  warning: {
    fontSize: 16,
    marginBottom: 18,
    marginTop: 2,
    textAlign: 'center',
    fontWeight: '400',
    opacity: 0.93,
    paddingHorizontal: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '90%',
    marginBottom: 24,
    marginTop: 8,
    gap: 18,
  },
  deleteButton: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    marginRight: 8,
    alignItems: 'center',
  },
  cancelButton: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    marginLeft: 8,
    alignItems: 'center',
  },
  deleteText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 17,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  cancelText: {
    fontWeight: 'bold',
    fontSize: 17,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
});

export default DeleteConfirmationModal;
