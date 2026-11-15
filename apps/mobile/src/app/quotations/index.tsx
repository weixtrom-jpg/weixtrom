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

interface QuotationVehicle {
  brand: string;
  model: string;
  year: number;
  plate: string;
}

interface QuotationItem {
  id: string;
  description: string;
  status: 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED';
  total: number;
  vehicle: QuotationVehicle;
  createdAt: string;
}

interface QuotationsResponse {
  data: QuotationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ---- Helpers ----

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  DRAFT: { label: 'Borrador', bg: colors.badgeGray.bg, color: colors.badgeGray.fg },
  SENT: { label: 'Recibida', bg: colors.badgeNavy.bg, color: colors.badgeNavy.fg },
  APPROVED: { label: 'Aprobada', bg: colors.badgeGreen.bg, color: colors.badgeGreen.fg },
  REJECTED: { label: 'Rechazada', bg: colors.badgeRed.bg, color: colors.badgeRed.fg },
};

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] || STATUS_CONFIG.DRAFT;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const formatCOP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
});

// ---- Component ----

export default function QuotationsList() {
  const router = useRouter();

  const [quotations, setQuotations] = useState<QuotationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuotations = useCallback(async (pageNum = 1, append = false) => {
    try {
      setError(null);
      const res = await api.get<QuotationsResponse>(
        `/quotations?page=${pageNum}&limit=20`,
      );
      if (append) {
        setQuotations((prev) => [...prev, ...res.data]);
      } else {
        setQuotations(res.data);
      }
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cargar cotizaciones';
      setError(message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadQuotations(1).finally(() => setIsLoading(false));
    }, [loadQuotations]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadQuotations(1);
    setIsRefreshing(false);
  }, [loadQuotations]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || page >= totalPages) return;
    setIsLoadingMore(true);
    await loadQuotations(page + 1, true);
    setIsLoadingMore(false);
  }, [isLoadingMore, page, totalPages, loadQuotations]);

  // ---- Render ----

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.navy} />
      </View>
    );
  }

  if (error && quotations.length === 0) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => {
          setIsLoading(true);
          loadQuotations(1).finally(() => setIsLoading(false));
        }}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (quotations.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Ionicons name="receipt-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Sin cotizaciones</Text>
          <Text style={styles.emptyText}>
            No tienes cotizaciones pendientes.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={quotations}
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
              onPress={() => router.push(`/quotations/${item.id}`)}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.totalText}>{formatCOP.format(item.total)}</Text>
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
  listContent: { padding: spacing.lg, paddingBottom: 32 },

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
  totalText: {
    fontFamily: typography.monoBold,
    fontSize: 16,
    color: colors.navy,
  },
  vehicleLabel: {
    fontFamily: typography.semiBold,
    fontSize: 15,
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

  // Loading more
  loadingMore: { paddingVertical: 16 },
});
