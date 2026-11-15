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
import { colors, typography, radii, shadows, sizes, spacing } from '../../theme/tokens';

// ---- Types ----

interface DiagnosticVehicle {
  brand: string;
  model: string;
  year: number;
  plate: string;
}

interface DiagnosticItem {
  id: string;
  description: string;
  status: 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';
  vehicle: DiagnosticVehicle;
  createdAt: string;
}

interface DiagnosticsResponse {
  data: DiagnosticItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ---- Helpers ----

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  PENDING: { label: 'Pendiente', bg: colors.badgeNavy.bg, color: colors.badgeNavy.fg },
  TAKEN: { label: 'En atencion', bg: colors.badgeAmber.bg, color: colors.badgeAmber.fg },
  DIAGNOSED: { label: 'Diagnosticada', bg: colors.badgeGreen.bg, color: colors.badgeGreen.fg },
  EXPIRED: { label: 'Expirada', bg: colors.badgeGray.bg, color: colors.badgeGray.fg },
};

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// ---- Component ----

export default function DiagnosticsList() {
  const router = useRouter();

  const [diagnostics, setDiagnostics] = useState<DiagnosticItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDiagnostics = useCallback(async (pageNum = 1, append = false) => {
    try {
      setError(null);
      const res = await api.get<DiagnosticsResponse>(
        `/diagnostics?page=${pageNum}&limit=10`,
      );
      if (append) {
        setDiagnostics((prev) => [...prev, ...res.data]);
      } else {
        setDiagnostics(res.data);
      }
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cargar solicitudes';
      setError(message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadDiagnostics(1).finally(() => setIsLoading(false));
    }, [loadDiagnostics]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadDiagnostics(1);
    setIsRefreshing(false);
  }, [loadDiagnostics]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || page >= totalPages) return;
    setIsLoadingMore(true);
    await loadDiagnostics(page + 1, true);
    setIsLoadingMore(false);
  }, [isLoadingMore, page, totalPages, loadDiagnostics]);

  // ---- Render ----

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.navy} />
      </View>
    );
  }

  if (error && diagnostics.length === 0) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => {
          setIsLoading(true);
          loadDiagnostics(1).finally(() => setIsLoading(false));
        }}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (diagnostics.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Ionicons name="search-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Sin solicitudes</Text>
          <Text style={styles.emptyText}>
            No tienes solicitudes. Solicita un diagnostico para tu vehiculo.
          </Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push('/diagnostics/new')}
          >
            <Text style={styles.addButtonText}>Solicitar diagnostico</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={diagnostics}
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
        renderItem={({ item }) => {
          const statusCfg = getStatusConfig(item.status);
          return (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => router.push(`/diagnostics/${item.id}`)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardId}>#{item.id.slice(0, 8).toUpperCase()}</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
                  <Text style={[styles.statusText, { color: statusCfg.color }]}>
                    {statusCfg.label}
                  </Text>
                </View>
              </View>
              <Text style={styles.vehicleLabel}>
                {item.vehicle?.brand} {item.vehicle?.model}
              </Text>
              <View style={styles.platePill}>
                <Text style={styles.platePillText}>{item.vehicle?.plate}</Text>
              </View>
              <Text style={styles.descriptionText} numberOfLines={2}>
                {item.description}
              </Text>
              <Text style={styles.dateText}>{formatDate(item.createdAt)}</Text>
            </TouchableOpacity>
          );
        }}
        ListFooterComponent={
          isLoadingMore ? (
            <ActivityIndicator size="small" color={colors.navy} style={styles.loadingMore} />
          ) : null
        }
      />

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => router.push('/diagnostics/new')}
      >
        <Ionicons name="add" size={28} color={colors.white} />
        <Text style={styles.fabText}>Nueva solicitud</Text>
      </TouchableOpacity>
    </View>
  );
}

// ---- Styles ----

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

  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardId: {
    fontFamily: typography.mono,
    fontSize: 12,
    color: colors.textSecondary,
  },
  vehicleLabel: {
    fontFamily: typography.semiBold,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  platePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.navy,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    height: 26,
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  platePillText: {
    fontFamily: typography.monoBold,
    fontSize: 12,
    color: colors.white,
    letterSpacing: 1,
  },
  descriptionText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    lineHeight: 20,
  },
  dateText: {
    fontFamily: typography.mono,
    fontSize: 12,
    color: colors.textMuted,
  },

  statusBadge: {
    paddingHorizontal: 10,
    height: 24,
    borderRadius: radii.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 12,
    fontFamily: typography.semiBold,
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: typography.semiBold,
    fontSize: 18,
    color: colors.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  addButton: {
    backgroundColor: colors.orange,
    paddingHorizontal: 24,
    height: sizes.buttonHeight,
    borderRadius: radii.button,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.buttonOrange,
  },
  addButtonText: {
    color: colors.white,
    fontFamily: typography.semiBold,
    fontSize: 15,
  },

  // Error
  errorText: {
    fontFamily: typography.regular,
    fontSize: 14,
    color: '#EF4444',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: colors.navy,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radii.button,
    minHeight: sizes.inputHeight,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: colors.orange,
    ...shadows.buttonOrange,
    elevation: 6,
  },
  fabText: {
    fontFamily: typography.semiBold,
    fontSize: 14,
    color: colors.white,
  },

  // Loading more
  loadingMore: { paddingVertical: 16 },
});
