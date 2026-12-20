import { useRouter } from "expo-router";
import { Globe, LogOut, Phone, ShieldCheck, Trash2, User } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { errorMessage, mobileApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { API_BASE_URL, EMERGENCY_NUMBERS, formatDate } from "@/lib/config";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import type { HealthResponse } from "@/lib/types";

export default function AccountScreen() {
  const router = useRouter();
  const { user, logout, eraseCareData, deleteAccount } = useAuth();
  const { lang, toggleLang, t } = useLanguage();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    setCheckingHealth(true);
    setHealthError(null);
    try {
      const res = await mobileApi.get<HealthResponse>("/health");
      setHealth(res.data);
    } catch (cause) {
      setHealth(null);
      setHealthError(errorMessage(cause));
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const handleEraseData = () => {
    Alert.alert(
      t("eraseCareData"),
      "This permanently removes all your care plans, appointments, reminders, expenses, and saved providers. Your account stays active.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: t("eraseCareData"),
          style: "destructive",
          onPress: () => {
            setBusy(true);
            setError(null);
            setFeedback(null);
            eraseCareData()
              .then(() => setFeedback("Care plan data erased."))
              .catch((cause) => setError(errorMessage(cause)))
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      setError("Enter your password to confirm account deletion.");
      return;
    }
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await deleteAccount(deletePassword);
      setDeletePassword("");
      setShowDeleteForm(false);
      setFeedback("Your account and data have been permanently deleted.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.iconRow}>
            <Globe size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>{t("language")}</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{lang === "en" ? "English" : "हिंदी"}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" style={styles.outlineBtn} onPress={toggleLang}>
          <Text style={styles.outlineBtnText}>
            {lang === "en" ? "Switch to हिंदी (Hindi)" : "Switch to English"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.iconRow}>
          <User size={18} color={colors.primary} />
          <Text style={styles.cardTitle}>{t("tabAccount")}</Text>
        </View>

        {user ? (
          <>
            <View style={styles.profileBox}>
              <Text style={styles.profileName}>{user.fullName}</Text>
              <Text style={styles.muted}>{user.email}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{user.role}</Text>
                </View>
                {user.isDemo ? (
                  <View style={styles.demoBadge}>
                    <Text style={styles.demoBadgeText}>Synthetic demo</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.muted}>Privacy consent: {formatDate(user.consentAt)}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              style={styles.outlineBtn}
              onPress={() => void logout()}
            >
              <LogOut size={16} color={colors.foreground} />
              <Text style={styles.outlineBtnText}>{t("signOut")}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.muted}>{t("signInPrompt")}</Text>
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
                style={styles.outlineBtnFlex}
                onPress={() => router.push("/register")}
              >
                <Text style={styles.outlineBtnText}>{t("createAccount")}</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      {feedback ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{feedback}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {user ? (
        <View style={styles.card}>
          <View style={styles.iconRow}>
            <ShieldCheck size={18} color={colors.primary} />
            <Text style={styles.cardTitle}>Privacy & data controls</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            style={styles.outlineBtn}
            disabled={busy}
            onPress={handleEraseData}
          >
            <Trash2 size={15} color={colors.danger} />
            <Text style={[styles.outlineBtnText, { color: colors.danger }]}>
              {t("eraseCareData")}
            </Text>
          </Pressable>
          {!showDeleteForm ? (
            <Pressable
              accessibilityRole="button"
              style={styles.dangerBtn}
              onPress={() => setShowDeleteForm(true)}
            >
              <Text style={styles.dangerBtnText}>{t("deleteAccount")}</Text>
            </Pressable>
          ) : (
            <View style={styles.deleteBox}>
              <Text style={styles.muted}>
                Confirm your password to permanently delete your account and all stored data.
              </Text>
              <TextInput
                value={deletePassword}
                onChangeText={setDeletePassword}
                placeholder="Account password"
                placeholderTextColor={colors.mutedForeground}
                secureTextEntry
                style={styles.input}
              />
              <View style={styles.btnRow}>
                <Pressable
                  accessibilityRole="button"
                  style={styles.outlineBtnFlex}
                  onPress={() => {
                    setShowDeleteForm(false);
                    setDeletePassword("");
                  }}
                >
                  <Text style={styles.outlineBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  style={styles.dangerBtnFlex}
                  disabled={busy}
                  onPress={() => void handleDeleteAccount()}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={styles.dangerBtnText}>Confirm delete</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("helplinesTitle")}</Text>
        {EMERGENCY_NUMBERS.map((line) => (
          <View key={line.number} style={styles.helplineRow}>
            <View style={styles.flex}>
              <Text style={styles.helplineNumber}>{line.number}</Text>
              <Text style={styles.muted}>{lang === "hi" ? line.labelHi : line.label}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${line.number}`}
              style={styles.callBtn}
              onPress={() => void Linking.openURL(`tel:${line.number}`)}
            >
              <Phone size={14} color={colors.primary} />
              <Text style={styles.callBtnText}>{t("call")}</Text>
            </Pressable>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{t("apiStatus")}</Text>
          <View
            style={[
              styles.statusBadge,
              health ? styles.statusOk : checkingHealth ? styles.statusWarn : styles.statusErr,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                {
                  color: health
                    ? colors.success
                    : checkingHealth
                      ? colors.warning
                      : colors.danger,
                },
              ]}
            >
              {health ? "Online" : checkingHealth ? "Checking" : "Offline"}
            </Text>
          </View>
        </View>
        <Text style={styles.muted}>{API_BASE_URL}</Text>
        {health ? (
          <Text style={styles.muted}>
            API {health.version} · DB: {health.database} · Guide: {health.assistant}
          </Text>
        ) : healthError ? (
          <Text style={styles.errorText}>{healthError}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          style={styles.outlineBtn}
          disabled={checkingHealth}
          onPress={() => void checkHealth()}
        >
          {checkingHealth ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={styles.outlineBtnText}>Check live API</Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.disclaimer}>
        Medilo provides indicative healthcare cost estimates and navigation information using
        synthetic/public demo data. It does not diagnose, prescribe, or replace a licensed doctor.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: colors.primary, textTransform: "capitalize" },
  demoBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  demoBadgeText: { fontSize: 11, fontWeight: "700", color: colors.accentForeground },
  profileBox: {
    backgroundColor: colors.muted,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  profileName: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  muted: { fontSize: 13, color: colors.mutedForeground, lineHeight: 18 },
  btnRow: { flexDirection: "row", gap: 8 },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  outlineBtnFlex: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  outlineBtnText: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
  dangerBtn: {
    backgroundColor: colors.danger,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnFlex: {
    flex: 1,
    backgroundColor: colors.danger,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  deleteBox: {
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  input: {
    minHeight: 46,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.foreground,
  },
  successBox: {
    backgroundColor: colors.successSoft,
    borderRadius: 12,
    padding: 12,
  },
  successText: { fontSize: 13, color: colors.success, fontWeight: "600" },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { fontSize: 13, color: colors.danger },
  helplineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  helplineNumber: { fontSize: 16, fontWeight: "700", color: colors.danger },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 38,
  },
  callBtnText: { fontSize: 13, fontWeight: "600", color: colors.primary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  statusOk: { backgroundColor: colors.successSoft },
  statusWarn: { backgroundColor: colors.warningSoft },
  statusErr: { backgroundColor: colors.dangerSoft },
  statusText: { fontSize: 11, fontWeight: "700" },
  disclaimer: {
    fontSize: 12,
    color: colors.mutedForeground,
    textAlign: "center",
    lineHeight: 17,
    paddingHorizontal: 8,
  },
});
