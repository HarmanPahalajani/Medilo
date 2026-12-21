import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Bookmark,
  BookmarkCheck,
  Calculator,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { errorMessage, mobileApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatInrRange, osmDirectionsUrl } from "@/lib/config";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import {
  PROVIDER_TYPE_LABELS,
  type ProviderDetail,
  type SavedProviderDto,
} from "@/lib/types";

export default function ProviderDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [provider, setProvider] = useState<ProviderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const res = await mobileApi.get<ProviderDetail>(`/providers/${encodeURIComponent(slug)}`);
      setProvider(res.data);
      if (user) {
        const savedRes = await mobileApi.get<SavedProviderDto[]>("/saved-providers");
        setSaved(savedRes.data.some((s) => s.providerId === res.data.id));
      } else {
        setSaved(false);
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [slug, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSave = async () => {
    if (!provider) return;
    if (!user) {
      router.push("/login");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = saved
        ? await mobileApi.delete<SavedProviderDto[]>(`/saved-providers/${provider.id}`)
        : await mobileApi.post<SavedProviderDto[]>("/saved-providers", {
            providerId: provider.id,
          });
      setSaved(res.data.some((s) => s.providerId === provider.id));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error && !provider) {
    return (
      <View style={styles.screenPadded}>
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
        <Pressable accessibilityRole="button" style={styles.outlineBtn} onPress={() => void load()}>
          <Text style={styles.outlineBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!provider) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Provider not found.</Text>
      </View>
    );
  }

  const address = [provider.addressLine, provider.city, provider.state, provider.pincode]
    .filter(Boolean)
    .join(", ");

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.badgeRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {PROVIDER_TYPE_LABELS[provider.type] ?? provider.type}
            </Text>
          </View>
          {provider.isDemo ? (
            <View style={styles.demoBadge}>
              <Text style={styles.demoBadgeText}>Synthetic demo</Text>
            </View>
          ) : null}
          {!provider.isDemo && provider.verified ? (
            <View style={styles.okBadge}>
              <Text style={styles.okBadgeText}>Verified</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.title}>{provider.name}</Text>
        <Text style={styles.desc}>{provider.description}</Text>

        <View style={styles.infoRow}>
          <MapPin size={16} color={colors.primary} />
          <Text style={styles.infoText}>{address || "Address not published"}</Text>
        </View>

        {provider.openingHours ? (
          <Text style={styles.metaText}>Hours: {provider.openingHours}</Text>
        ) : null}
        <Text style={styles.metaText}>
          Source: {provider.dataSource.name}
          {provider.lastUpdatedAt ? ` · Updated ${formatDate(provider.lastUpdatedAt)}` : ""}
        </Text>

        <View style={styles.btnRow}>
          {provider.phone ? (
            <Pressable
              accessibilityRole="button"
              style={styles.outlineBtnFlex}
              onPress={() => void Linking.openURL(`tel:${provider.phone.replace(/\s+/g, "")}`)}
            >
              <Phone size={16} color={colors.primary} />
              <Text style={styles.outlineBtnText}>{t("call")}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            style={saved ? styles.outlineBtnFlex : styles.primaryBtnFlex}
            disabled={saving}
            onPress={() => void toggleSave()}
          >
            {saving ? (
              <ActivityIndicator color={saved ? colors.primary : colors.white} />
            ) : saved ? (
              <>
                <BookmarkCheck size={16} color={colors.primary} />
                <Text style={styles.outlineBtnText}>{t("savedProvider")}</Text>
              </>
            ) : (
              <>
                <Bookmark size={16} color={colors.white} />
                <Text style={styles.primaryBtnText}>{t("saveProvider")}</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.btnRow}>
          <Pressable
            accessibilityRole="button"
            style={styles.outlineBtnFlex}
            onPress={() =>
              void Linking.openURL(osmDirectionsUrl(provider.latitude, provider.longitude))
            }
          >
            <Navigation size={16} color={colors.primary} />
            <Text style={styles.outlineBtnText}>{t("openDirections")}</Text>
          </Pressable>
          {provider.website ? (
            <Pressable
              accessibilityRole="button"
              style={styles.outlineBtnFlex}
              onPress={() => void Linking.openURL(provider.website as string)}
            >
              <ExternalLink size={16} color={colors.primary} />
              <Text style={styles.outlineBtnText}>{t("website")}</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          style={styles.primaryBtn}
          onPress={() =>
            router.push({
              pathname: "/(tabs)/estimator",
              params: {
                city: provider.city,
                serviceId: provider.services[0]?.service.id ?? "",
              },
            })
          }
        >
          <Calculator size={16} color={colors.white} />
          <Text style={styles.primaryBtnText}>
            {t("estimateHere")} ({provider.city})
          </Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Services & indicative prices</Text>
      {provider.services.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            No active source-backed price records listed yet. Request a written estimate directly.
          </Text>
        </View>
      ) : (
        provider.services.map((entry) => (
          <View key={entry.service.id} style={styles.card}>
            <Text style={styles.serviceName}>{entry.service.name}</Text>
            <Text style={styles.muted}>{entry.service.description}</Text>
            {entry.pricing.map((rec) => (
              <View key={rec.id} style={styles.pricingBox}>
                <View style={styles.rowBetween}>
                  <Text style={styles.priceRange}>
                    {formatInrRange(rec.minPrice, rec.maxPrice)}
                  </Text>
                  <View
                    style={[
                      styles.confBadge,
                      rec.confidence === "high"
                        ? styles.okBadge
                        : rec.confidence === "medium"
                          ? styles.demoBadge
                          : styles.errBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.confText,
                        {
                          color:
                            rec.confidence === "high"
                              ? colors.success
                              : rec.confidence === "medium"
                                ? colors.accentForeground
                                : colors.danger,
                        },
                      ]}
                    >
                      {rec.confidence}
                    </Text>
                  </View>
                </View>
                <Text style={styles.metaText}>
                  Source: {rec.source.name}
                  {rec.source.isDemo ? " (demo)" : ""} · Updated {formatDate(rec.lastUpdatedAt)}
                </Text>
                {rec.notes ? <Text style={styles.metaText}>Note: {rec.notes}</Text> : null}
              </View>
            ))}
          </View>
        ))
      )}

      <Text style={styles.disclaimer}>{t("estimateDisclaimer")}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenPadded: { flex: 1, backgroundColor: colors.background, padding: 16, gap: 12 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  demoBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  demoBadgeText: { fontSize: 11, fontWeight: "700", color: colors.accentForeground },
  okBadge: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  okBadgeText: { fontSize: 11, fontWeight: "700", color: colors.success },
  errBadge: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  confBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  confText: { fontSize: 11, fontWeight: "700", textTransform: "capitalize" },
  title: { fontSize: 21, fontWeight: "700", color: colors.foreground },
  desc: { fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  infoText: { flex: 1, fontSize: 13, color: colors.foreground, lineHeight: 19 },
  metaText: { fontSize: 12, color: colors.mutedForeground, lineHeight: 17 },
  muted: { fontSize: 13, color: colors.mutedForeground, lineHeight: 18 },
  btnRow: { flexDirection: "row", gap: 8 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  primaryBtnFlex: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  primaryBtnText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  outlineBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  outlineBtnFlex: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  outlineBtnText: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.foreground, marginTop: 4 },
  serviceName: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  pricingBox: {
    backgroundColor: colors.muted,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  priceRange: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { fontSize: 13, color: colors.danger },
  disclaimer: {
    fontSize: 12,
    color: colors.mutedForeground,
    textAlign: "center",
    paddingHorizontal: 8,
  },
});
