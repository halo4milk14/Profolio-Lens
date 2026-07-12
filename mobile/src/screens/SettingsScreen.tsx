import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch } from 'react-native';

export default function SettingsScreen() {
  const [notifications, setNotifications] = React.useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Push Notifications</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Price Alerts</Text>
          <Switch value={notifications} onValueChange={setNotifications} />
        </View>
      </View>
      
      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>Import from Exchange API</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>Import CSV</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={[styles.button, styles.dangerButton]}>
        <Text style={[styles.buttonText, styles.dangerText]}>Clear All Data</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0e1a', padding: 20, paddingTop: 60 },
  title: { fontSize: 24, fontWeight: '700', color: '#ffffff', marginBottom: 20 },
  card: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#ffffff', marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { color: '#9ca3af', fontSize: 14 },
  button: {
    backgroundColor: '#06b6d4',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonText: { color: '#ffffff', fontWeight: '600', fontSize: 16 },
  dangerButton: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#ef4444' },
  dangerText: { color: '#ef4444' },
});
