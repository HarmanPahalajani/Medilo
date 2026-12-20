import { useRouter } from "expo-router";
import { Bookmark, Calendar, CheckCircle2, Circle, Lock } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { errorMessage, mobileApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatInr } from "@/lib/config";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import type { CarePlanDetail, SavedProviderDto } from "@/lib/types";

export default function CarePlanScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();

  const [plans, setPlans] = useState<CarePlanDetail[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [savedProviders, setSavedProviders] = useState<SavedProviderDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [plansRes, savedRes] = await Promise.all([
        mobileApi.get<CarePlanDetail[]>("/care-plans"),
        mobileApi.get<SavedProviderDto[]>("/saved-providers"),
      ]);
      setPlans(plansRes.data);
      setSavedProviders(savedRes.data);
      setSelectedPlanId((current) =>
        current && plansRes.data.some((p) => p.id === current)
          ? current
          : plansRes.data[0]?.id ?? null,
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadData();
    } else {
      setPlans([]);
      setSelectedPlanId(null);
      setSavedProviders([]);
      setError(null);
    }
  }, [user, loadData]);

  const toggleReminder = async (reminderId: string, completed: boolean) => {
    setTogglingId(reminderId);
    setError(null);
    try {
      await mobileApi.patch(`/reminders/${reminderId}`, { completed: !completed });
      setPlans((prev) =>
        prev.map((plan) => ({
          ...plan,
          reminders: plan.reminders.map((rem) =>
            rem.id === reminderId ? { ...rem, completed: !completed } : rem,
          ),
        })),
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setTogglingId(null);
    }
  };

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.authCard}>
          <View style={styles.lockCircle}>
            <Lock size={24} color={colors.primary} />
          </View>
          <Text style={styles.title}>{t("tabCarePlan")}</Text>
          <Text style={styles.authDesc}>{t("signInPrompt")}</Text>
          <View style={styles.btnRow}>
            <Pressable
              accessibilityRole="button"
              style={styles.primaryBtn}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.primaryBtnText}>{t("signIn")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={styles.outlineBtn}
              onPress={() => router.push("/register")}
            >
              <Text style={styles.outlineBtnText}>{t("createAccount")}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  const activePlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;

  if (loading && plans.length === 0 && savedProviders.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadData(true)}
          tintColor={colors.primary}
        />
      }
    >
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void loadData()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {plans.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {plans.map((plan) => {
            const selected = plan.id === activePlan?.id;
            return (
              <Pressable
                key={plan.id}
                onPress={() => setSelectedPlanId(plan.id)}
                style={[styles.chip, selected && styles.chipActive]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>{plan.title}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {!activePlan ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No care plans yet</Text>
          <Text style={styles.muted}>
            Create or manage care plans from the Medilo web app; saved hospitals and labs appear below.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{activePlan.title}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{activePlan.status}</Text>
              </View>
            </View>
            {activePlan.notes ? <Text style={styles.muted}>{activePlan.notes}</Text> : null}

            <View style={styles.totalsRow}>
              <View style={styles.totalBox}>
                <Text style={styles.totalLabel}>{t("planned")}</Text>
                <Text style={styles.totalValue}>{formatInr(activePlan.totals.planned)}</Text>
              </View>
              <View style={styles.totalBox}>
                <Text style={styles.totalLabel}>{t("paid")}</Text>
                <Text style={[styles.totalValue, { color: colors.success }]}>
                  {formatInr(activePlan.totals.paid)}
                </Text>
              </View>
              <View style={styles.totalBox}>
                <Text style={styles.totalLabel}>{t("total")}</Text>
                <Text style={[styles.totalValue, { color: colors.primary }]}>
                  {formatInr(activePlan.totals.total)}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>{t("reminders")}</Text>
          <View style={styles.card}>
            {activePlan.reminders.length === 0 ? (
              <Text style={styles.muted}>No reminders scheduled.</Text>
            ) : (
              activePlan.reminders.map((rem) => (
                <Pressable
                  key={rem.id}
                  onPress={() => void toggleReminder(rem.id, rem.completed)}
                  disabled={togglingId === rem.id}
                  style={styles.reminderRow}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: rem.completed }}
                >
                  {rem.completed ? (
                    <CheckCircle2 size={20} color={colors.success} />
                  ) : (
                    <Circle size={20} color={colors.mutedForeground} />
                  )}
                  <View style={styles.flex}>
                    <Text style={[styles.itemTitle, rem.completed && styles.completedText]}>
                      {rem.title}
                    </Text>
                    <Text style={styles.muted}>Due {formatDate(rem.dueAt)}</Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>

          <Text style={styles.sectionTitle}>{t("appointments")}</Text>
          {activePlan.appointments.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.muted}>No appointments scheduled.</Text>
            </View>
          ) : (
            activePlan.appointments.map((appt) => (
              <View key={appt.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.iconRow}>
                    <Calendar size={16} color={colors.primary} />
                    <Text style={styles.itemTitle}>{appt.title}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{appt.status}</Text>
                  </View>
                </View>
                <Text style={styles.muted}>
                  {formatDate(appt.scheduledAt)}
                  {appt.providerName ? ` · ${appt.providerName}` : ""}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>{t("expenses")}</Text>
          <View style={styles.card}>
            {activePlan.expenses.length === 0 ? (
              <Text style={styles.muted}>No planned or paid expenses recorded.</Text>
            ) : (
              activePlan.expenses.map((exp) => (
                <View key={exp.id} style={styles.expenseRow}>
                  <View style={styles.flex}>
                    <Text style={styles.itemTitle}>{exp.label}</Text>
                    <Text style={styles.muted}>
                      {exp.category} · {exp.status}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.expenseAmount,
                      exp.status === "paid" && { color: colors.success },
                    ]}
                  >
                    {formatInr(exp.amount)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}

      <Text style={styles.sectionTitle}>
        {t("savedProviders")} ({savedProviders.length})
      </Text>
      {savedProviders.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            Save any hospital, clinic, or diagnostic centre from Providers to keep it handy here.
          </Text>
        </View>
      ) : (
        savedProviders.map((item) => (
          <Pressable
            key={item.providerId}
            style={styles.card}
            onPress={() => router.push(`/providers/${item.provider.slug}`)}
          >
            <View style={styles.iconRow}>
              <Bookmark size={16} color={colors.primary} />
              <Text style={styles.itemTitle}>{item.provider.name}</Text>
            </View>
            <Text style={styles.muted}>
              {item.provider.city}, {item.provider.state}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  flex: { flex: 1 },
  authCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  lockCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 19, fontWeight: "700", color: colors.foreground },
  authDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.mutedForeground,
    textAlign: "center",
  },
  btnRow: { flexDirection: "row", gap: 10, width: "100%", marginTop: 4 },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  primaryBtnText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  outlineBtn: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  outlineBtnText: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
  chipRow: { gap: 8, paddingVertical: 2 },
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
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  cardTitle: { flex: 1, fontSize: 17, fontWeight: "700", color: colors.foreground },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 4 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
    textTransform: "capitalize",
  },
  totalsRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  totalBox: {
    flex: 1,
    backgroundColor: colors.muted,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  totalLabel: { fontSize: 11, color: colors.mutedForeground, fontWeight: "600" },
  totalValue: { fontSize: 14, fontWeight: "700", color: colors.foreground },
  reminderRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  itemTitle: { fontSize: 14, fontWeight: "600", color: colors.foreground },
  completedText: { textDecorationLine: "line-through", color: colors.mutedForeground },
  muted: { fontSize: 13, color: colors.mutedForeground, lineHeight: 18 },
  expenseRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 2,
  },
  expenseAmount: { fontSize: 14, fontWeight: "700", color: colors.foreground },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: colors.danger },
  retryBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  retryText: { fontSize: 13, fontWeight: "700", color: colors.danger },
});
