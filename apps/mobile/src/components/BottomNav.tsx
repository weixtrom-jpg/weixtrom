import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const TABS = [
  { key: '/(tabs)', label: 'Inicio', icon: 'home-outline' as const, iconActive: 'home' as const },
  { key: '/(tabs)/vehicles', label: 'Vehiculos', icon: 'car-outline' as const, iconActive: 'car' as const },
  { key: '/(tabs)/services', label: 'Servicios', icon: 'construct-outline' as const, iconActive: 'construct' as const },
  { key: '/(tabs)/invoices', label: 'Facturas', icon: 'document-text-outline' as const, iconActive: 'document-text' as const },
  { key: '/(tabs)/profile', label: 'Perfil', icon: 'person-outline' as const, iconActive: 'person' as const },
];

export function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <View style={styles.container}>
      {TABS.map((tab) => {
        const isActive = pathname === tab.key || (tab.key === '/(tabs)' && pathname === '/');
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => router.push(tab.key as any)}
          >
            <Ionicons
              name={isActive ? tab.iconActive : tab.icon}
              size={22}
              color={isActive ? '#FF6B35' : '#6B7280'}
            />
            <Text style={[styles.label, isActive && styles.labelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E2E6ED',
    height: 64,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontSize: 11,
    color: '#6B7280',
  },
  labelActive: {
    color: '#FF6B35',
  },
});
