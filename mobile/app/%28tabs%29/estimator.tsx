import { useLocalSearchParams } from "expo-router";
import { AlertCircle, Calculator } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { errorMessage, mobileApi } from "@/lib/api";
import { formatInr, formatInrRange } from "@/lib/config";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import {
  ROOM_LABELS,
  type CatalogResponse,
  type EstimateResponse,
  type RoomCategory,
} from "@/lib/types";

const ROOM_OPTIONS: Array<{ value: RoomCategory | ""; label: string }> = [
  { value: "", label: "Semi-Private / Base" },
  { value: "general", label: ROOM_LABELS.general },
  { value: "semi_private", label: ROOM_LABELS.semi_private },
  { value: "private", label: ROOM_LABELS.private },
];

export default function EstimatorScreen() {
  const params = useLocalSearchParams<{ city?: string; serviceId?: string }>();
  const { t } = useLanguage();

  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("");
  const [roomCategory, setRoomCategory] = useState<RoomCategory | "">("");
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoRanRef = useRef(false);

  const runEstimateFor = useCallback(
    async (svcId: string, city: string, room: RoomCategory | "") => {
      if (!svcId || !city) return;
      setLoadingEstimate(true);
      setError(null);
      try {
        const qs = new URLSearchParams({
          serviceId: svcId,
          city,
        });
        if (room) qs.set("roomCategory", room);
        const res = await mobileApi.get<EstimateResponse>(`/estimates?${qs.toString()}`);
        setEstimate(res.data);
      } catch (cause) {
        setError(errorMessage(cause));
        setEstimate(null);
      } finally {
        setLoadingEstimate(false);
      }
    },
    [],
  );

  useEffect(() => {
    mobileApi
      .get<CatalogResponse>("/catalog")
      .then((res) => {
        setCatalog(res.data);
        const coreServices = res.data.services.filter((s) => s.category !== "medicine");
        const cataract = coreServices.find((s) => s.slug.includes("cataract"));
        const defaultService = params.serviceId || cataract?.id || coreServices[0]?.id || "";
        const defaultCity =
          params.city ||
          (res.data.cities.includes("Jaipur") ? "Jaipur" : res.data.cities[0] || "");
        setSelectedServiceId(defaultService);
        setSelectedCity(defaultCity);
        if (!autoRanRef.current && defaultService && defaultCity) {
          autoRanRef.current = true;
          void runEstimateFor(defaultService, defaultCity, "");
        }
      })
      .catch((cause) => setError(errorMessage(cause)))
      .finally(() => setLoadingCatalog(false));
  }, [params.city, params.serviceId, runEstimateFor]);

  const coreServices = useMemo(
    () => (catalog?.services ?? []).filter((service) => service.category !== "medicine"),
    [catalog],
  );

  if (loadingCatalog) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.label}>Treatment / service ({coreServices.length})</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {coreServices.map((service) => {
            const active = service.id === selectedServiceId;
            return (
              <Pressable
                key={service.id}
                onPress={() => setSelectedServiceId(service.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{service.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>City</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {(catalog?.cities ?? []).map((city) => {
            const active = city === selectedCity;
            return (
              <Pressable
                key={city}
                onPress={() => setSelectedCity(city)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{city}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Room category</Text>
        <View style={styles.chipRowWrap}>
          {ROOM_OPTIONS.map((room) => {
            const active = room.value === roomCategory;
            return (
              <Pressable
                key={room.value || "any"}
                onPress={() => setRoomCategory(room.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{room.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          style={styles.primaryBtn}
          onPress={() => void runEstimateFor(selectedServiceId, selectedCity, roomCategory)}
          disabled={loadingEstimate}
        >
          {loadingEstimate ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Calculator size={18} color={colors.white} />
              <Text style={styles.primaryBtnText}>{t("estimateButton")}</Text>
            </>
          )}
        </Pressable>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {estimate ? (
        <View style={styles.results}>
          <Text style={styles.sectionTitle}>
            {estimate.service.name} — {estimate.city}
          </Text>

          {estimate.publicReference ? (
            <View style={styles.card}>
              <Text style={styles.refHeading}>{estimate.publicReference.label}</Text>
              <Text style={styles.muted}>
                {estimate.publicReference.appliedTierLabel} ·{" "}
                {estimate.publicReference.pmjayPackageTotalInr !== null
                  ? `PM-JAY ${formatInr(estimate.publicReference.pmjayPackageTotalInr)}`
                  : "PM-JAY UNVERIFIED"}{" "}
                ·{" "}
                {estimate.publicReference.totalNabhInr !== null
                  ? `CGHS NABH ${formatInr(estimate.publicReference.totalNabhInr)}`
                  : "CGHS UNVERIFIED"}
              </Text>
              <View style={styles.divider} />
              {estimate.publicReference.items.map((item) => (
                <View key={item.serviceId} style={styles.lineItem}>
                  <Text style={styles.lineName}>
                    {item.serviceName} ({item.quantity}x)
                  </Text>
                  <Text style={styles.lineValue}>
                    {item.appliedTotalNabhInr !== null
                      ? formatInr(item.appliedTotalNabhInr)
                      : item.pmjayTierRateInr !== null
                        ? formatInr(item.pmjayTierRateInr)
                        : "UNVERIFIED"}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {estimate.privateAssumption ? (
            <View style={styles.card}>
              <Text style={styles.optionName}>{estimate.privateAssumption.label}</Text>
              <Text style={styles.totalPrice}>
                {estimate.privateAssumption.estimatedMinInr !== null &&
                estimate.privateAssumption.estimatedMaxInr !== null
                  ? formatInrRange(
                      estimate.privateAssumption.estimatedMinInr,
                      estimate.privateAssumption.estimatedMaxInr,
                    )
                  : "UNVERIFIED"}
              </Text>
              <Text style={styles.sourceText}>{estimate.privateAssumption.disclaimer}</Text>
            </View>
          ) : null}

          {estimate.options.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.muted}>
                No Synthetic sample quote records seeded for this city & service. Refer to the{" "}
                {estimate.publicReference?.label ?? "official public reference"} above.
              </Text>
            </View>
          ) : (
            estimate.options.map((opt) => (
              <View key={opt.providerId} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.optionName}>{opt.providerName}</Text>
                  <View style={styles.confBadge}>
                    <Text style={styles.confText}>{opt.quoteLabel || "Synthetic sample quote"}</Text>
                  </View>
                </View>
                <Text style={styles.totalPrice}>{formatInrRange(opt.totalMin, opt.totalMax)}</Text>
                <View style={styles.divider} />
                {opt.items.map((item) => (
                  <View key={item.serviceId} style={styles.lineItem}>
                    <Text style={styles.lineName}>{item.serviceName}</Text>
                    <Text style={[styles.lineValue, !item.available && styles.missingText]}>
                      {item.available ? formatInrRange(item.minPrice, item.maxPrice) : "Not listed"}
                    </Text>
                  </View>
                ))}
                {opt.missingComponents.length > 0 ? (
                  <View style={styles.warnBox}>
                    <AlertCircle size={14} color={colors.warning} />
                    <Text style={styles.warnText}>
                      Missing from source data: {opt.missingComponents.join(", ")}
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.sourceText}>Source: {opt.sourceNames.join(", ")}</Text>
              </View>
            ))
          )}
          <Text style={styles.disclaimer}>{t("estimateDisclaimer")}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  label: { fontSize: 13, fontWeight: "700", color: colors.foreground },
  chipRow: { gap: 8, paddingVertical: 2 },
  chipRowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 38,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.foreground, fontWeight: "500" },
  chipTextActive: { color: colors.white, fontWeight: "600" },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 48,
    marginTop: 4,
  },
  primaryBtnText: { color: colors.white, fontSize: 15, fontWeight: "700" },
  results: { gap: 12 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: colors.foreground },
  refHeading: { fontSize: 15, fontWeight: "700", color: colors.primary },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  optionName: { flex: 1, fontSize: 16, fontWeight: "700", color: colors.foreground },
  confBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  confText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  totalPrice: { fontSize: 22, fontWeight: "700", color: colors.primary },
  divider: { height: 1, backgroundColor: colors.border },
  lineItem: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  lineName: { flex: 1, fontSize: 13, color: colors.inkSoft },
  lineValue: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  missingText: { color: colors.warning, fontWeight: "500" },
  warnBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.warningSoft,
    padding: 10,
    borderRadius: 10,
  },
  warnText: { flex: 1, fontSize: 12, color: colors.warning },
  sourceText: { fontSize: 11, color: colors.mutedForeground },
  disclaimer: { fontSize: 12, color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 8 },
  muted: { fontSize: 14, color: colors.mutedForeground },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { fontSize: 13, color: colors.danger },
});
