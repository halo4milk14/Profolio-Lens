import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function TransactionsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Transactions</Text>
      <Text style={styles.empty}>Import data to see your transactions</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0e1a', padding: 20, paddingTop: 60 },
  title: { fontSize: 24, fontWeight: '700', color: '#ffffff', marginBottom: 20 },
  empty: { color: '#6b7280', textAlign: 'center', marginTop: 40 },
});
