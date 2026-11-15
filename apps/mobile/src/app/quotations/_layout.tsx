import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { BottomNav } from '../../components/BottomNav';
import { colors, typography } from '../../theme/tokens';

export default function QuotationsLayout() {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.white },
            headerTintColor: colors.navy,
            headerTitleStyle: { fontFamily: typography.semiBold, fontSize: 16 },
            headerShadowVisible: false,
            headerBackTitleVisible: false,
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Mis cotizaciones' }} />
          <Stack.Screen name="[id]" options={{ title: 'Detalle cotizacion' }} />
        </Stack>
      </View>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
});
