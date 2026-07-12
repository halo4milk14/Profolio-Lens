import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';

export default function DashboardScreen() {
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Portfolio Lens</Text>
        <Text style={styles.subtitle}>Crypto Intelligence</Text>
      </View>
      
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Total Value</Text>
        <Text style={styles.cardValue}>$0.00</Text>
      </View>
      
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Import your data to get started</Text>
        <Text style={styles.cardSub}>Go to Settings → Import Data</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0e1a' },
  header: { padding: 20, paddingTop: 60 },
  title: { fontSize: 28, fontWeight: '800', color: '#ffffff' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  card: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  cardLabel: { fontSize: 12, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 },
  cardValue: { fontSize: 24, fontWeight: '700', color: '#ffffff', marginTop: 4 },
  cardSub: { fontSize: 13, color: '#9ca3af', marginTop: 4 },
});
