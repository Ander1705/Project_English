import { StyleSheet, Text, View, useColorScheme } from 'react-native';

// Pantalla provisional: se reemplaza por Inicio cuando se apruebe la dirección visual.
export default function Inicio() {
  const oscuro = useColorScheme() === 'dark';
  return (
    <View style={[styles.contenedor, { backgroundColor: oscuro ? '#000' : '#fff' }]}>
      <Text style={[styles.titulo, { color: oscuro ? '#fff' : '#000' }]}>Eco</Text>
      <Text style={{ color: oscuro ? '#aaa' : '#555' }}>Escucha, repite, recuerda.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  titulo: { fontSize: 48, fontWeight: '700' },
});
