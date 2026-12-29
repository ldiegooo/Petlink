import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>ENTORNO MÓVIL LISTO</Text>
        </View>
        <Text style={styles.title}>PETLINK</Text>
        <Text style={styles.subtitle}>
          Localización comunitaria de mascotas extraviadas y adopción responsable.
        </Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Base Expo + TypeScript activa</Text>
          <Text style={styles.cardBody}>
            La aplicación móvil arrancó correctamente en modo compatible con Expo Go.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  badge: {
    backgroundColor: '#E8F5EC',
    borderColor: '#2E7D47',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 16,
  },
  badgeText: {
    color: '#2E7D47',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: '#2E7D47',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 28,
    maxWidth: 320,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#F7FBF8',
    borderColor: '#D1E7D8',
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#4B5563',
  },
});
