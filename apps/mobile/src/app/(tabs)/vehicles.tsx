import { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { colors, typography, radii, shadows, spacing, sizes } from '../../theme/tokens';

interface Vehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  color?: string;
  status: 'ACTIVE' | 'INACTIVE';
}

interface VehiclesResponse {
  data: Vehicle[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function VehiclesTab() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadVehicles = useCallback(async (pageNum = 1, append = false) => {
    try {
      setError(null);
      const res = await api.get<VehiclesResponse>(
        `/vehicles?page=${pageNum}&limit=10&status=ALL`,
      );
      if (append) {
        setVehicles((prev) => [...prev, ...res.data]);
      } else {
        setVehicles(res.data);
      }
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cargar vehiculos';
      setError(message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadVehicles(1).finally(() => setIsLoading(false));
    }, [loadVehicles]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadVehicles(1);
    setIsRefreshing(false);
  }, [loadVehicles]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || page >= totalPages) return;
    setIsLoadingMore(true);
    await loadVehicles(page + 1, true);
    setIsLoadingMore(false);
  }, [isLoadingMore, page, totalPages, loadVehicles]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.navy} />
      </View>
    );
  }

  if (error && vehicles.length === 0) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => {
          setIsLoading(true);
          loadVehicles(1).finally(() => setIsLoading(false));
        }}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (vehicles.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconBox}>
            <Ionicons name="car-outline" size={32} color={colors.navy} />
          </View>
          <Text style={styles.emptyTitle}>Sin vehiculos registrados</Text>
          <Text style={styles.emptyText}>
            Registra tu primer vehiculo para empezar a gestionar su mantenimiento.
          </Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/vehicle/register')}
          >
            <Ionicons name="add" size={18} color={colors.white} style={{ marginRight: 6 }} />
            <Text style={styles.addButtonText}>Agregar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={vehicles}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.navy}
            colors={[colors.navy]}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.7}
            onPress={() => router.push(`/vehicle/${item.id}`)}
          >
            <View style={styles.cardRow}>
              <View style={styles.carIconBox}>
                <Ionicons name="car" size={22} color={colors.navy} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.vehicleName}>
                  {item.brand} {item.model}
                </Text>
                <Text style={styles.vehicleYear}>
                  {item.year}
                  {item.color ? ` - ${item.color}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <View style={styles.platePill}>
                  <Text style={styles.plateText}>{item.plate}</Text>
                </View>
                <View style={[styles.statusBadge, item.status === 'ACTIVE' ? styles.statusActive : styles.statusInactive]}>
                  <Text style={[styles.statusText, item.status === 'ACTIVE' ? styles.statusTextActive : styles.statusTextInactive]}>
                    {item.status === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                  </Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListFooterComponent={
          isLoadingMore ? (
            <ActivityIndicator
              size="small"
              color={colors.navy}
              style={styles.loadingMore}
            />
          ) : null
        }
      />

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => router.push('/vehicle/register')}
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  centered: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  listContent: { padding: spacing.lg, paddingBottom: 80 },

  // Card
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  carIconBox: {
    width: sizes.iconBoxMedium,
    height: sizes.iconBoxMedium,
    borderRadius: radii.iconBox,
    backgroundColor: colors.badgeNavy.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  vehicleName: {
    fontSize: 16,
    fontFamily: typography.bold,
    color: colors.textPrimary,
  },
  vehicleYear: {
    fontSize: 13,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    marginTop: 2,
  },
  platePill: {
    backgroundColor: colors.navy,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateText: {
    fontFamily: typography.monoBold,
    fontSize: 12,
    color: colors.white,
  },

  // Status badge
  statusBadge: {
    paddingHorizontal: 9,
    height: 22,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusActive: {
    backgroundColor: colors.badgeGreen.bg,
  },
  statusInactive: {
    backgroundColor: colors.badgeGray.bg,
  },
  statusText: {
    fontSize: 11,
    fontFamily: typography.semiBold,
  },
  statusTextActive: {
    color: colors.badgeGreen.fg,
  },
  statusTextInactive: {
    color: colors.badgeGray.fg,
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconBox: {
    width: sizes.iconBoxLarge,
    height: sizes.iconBoxLarge,
    borderRadius: radii.iconBox,
    backgroundColor: colors.badgeNavy.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: typography.semiBold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xxl,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orange,
    paddingHorizontal: 24,
    height: sizes.inputHeight,
    borderRadius: radii.button,
    ...shadows.buttonOrange,
  },
  addButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 14,
  },

  // Error state
  errorText: {
    fontSize: 14,
    fontFamily: typography.regular,
    color: colors.error,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  retryButton: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    height: sizes.inputHeight,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 14,
  },

  // FAB
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.buttonOrange,
  },

  // Loading more
  loadingMore: { paddingVertical: spacing.lg },
});
