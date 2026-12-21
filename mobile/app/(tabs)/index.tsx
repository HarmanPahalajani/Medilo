import { Link } from "expo-router";
import { MapPin, Search } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { EmergencyBar } from "@/components/EmergencyBar";
import { errorMessage, mobileApi } from "@/lib/api";
import { formatInrRange } from "@/lib/config";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import { PROVIDER_TYPE_LABELS, type ProviderSummary } from "@/lib/types";

export default function ProvidersScreen() {
  const { t } = useLanguage();
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDirectory = useCallback(async (cityFilter: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ pageSize: "20" });
      if (cityFilter.trim()) qs.set("city", cityFilter.trim());
      const res = await mobileApi.get<ProviderSummary[]>(`/providers?${qs.toString()}`);
      setProviders(res.data);
    } catch (cause) {
      setError(errorMessage(cause));
      setProviders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory("");
  }, [loadDirectory]);

  const handleSearch = () => {
    setCity(query.trim());
    loadDirectory(query.trim());
  };

  return (
    <View style={styles.screen}>
      <FlatList
        data={providers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDirectory(city, true)}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <Text style={styles.tagline}>{t("brandTagline")}</Text>
            <EmergencyBar />
            <View style={styles.searchRow}>
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder={t("searchPlaceholder")}
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="search"
                onSubmitEditing={handleSearch}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("searchButton")}
                style={styles.searchBtn}
                onPress={handleSearch}
              >
                <Search size={18} color={colors.white} />
                <Text style={styles.searchBtnText}>{t("searchButton")}</Text>
              </Pressable>
            </View>
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <View style={styles.centerBox}>
              <Text style={styles.emptyText}>{t("emptyProviders")}</Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <Link href={`/providers/${item.slug}`} asChild>
            <Pressable style={styles.card}>
              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{PROVIDER_TYPE_LABELS[item.type]}</Text>
                </View>
                {item.isDemo ? (
                  <View style={styles.demoBadge}>
                    <Text style={styles.demoBadgeText}>Synthetic demo</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.name}>{item.name}</Text>
              <View style={styles.locRow}>
                <MapPin size={14} color={colors.primary} />
                <Text style={styles.locText} numberOfLines={1}>
                  {[item.addressLine, item.city, item.state].filter(Boolean).join(", ")}
                </Text>
              </View>
              <View style={styles.priceBox}>
                <Text style={styles.priceLabel}>
                  {item.indicativeFrom !== null ? "Indicative prices from" : "Source-backed pricing"}
                </Text>
                <Text style={styles.priceValue}>
                  {item.indicativeFrom !== null
                    ? formatInrRange(item.indicativeFrom, item.indicativeTo)
                    : "No price data listed"}
                </Text>
              </View>
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: 16, gap: 12, paddingBottom: 28 },
  headerStack: { gap: 12, marginBottom: 4 },
  tagline: { fontSize: 14, color: colors.mutedForeground, fontWeight: "500" },
  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: {
    flex: 1,
    minHeight: 46,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.foreground,
  },
  searchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchBtnText: { color: colors.white, fontWeight: "600", fontSize: 14 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: "600", color: colors.primary },
  demoBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  demoBadgeText: { fontSize: 11, fontWeight: "600", color: colors.accentForeground },
  name: { fontSize: 17, fontWeight: "700", color: colors.foreground },
  locRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locText: { flex: 1, fontSize: 13, color: colors.mutedForeground },
  priceBox: {
    backgroundColor: colors.muted,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 2,
  },
  priceLabel: { fontSize: 11, color: colors.mutedForeground, fontWeight: "600" },
  priceValue: { fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 2 },
  centerBox: { paddingVertical: 40, alignItems: "center" },
  emptyText: { fontSize: 14, color: colors.mutedForeground, textAlign: "center" },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { fontSize: 13, color: colors.danger },
});
