import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DEMO_PATIENT_EMAIL, DEMO_PATIENT_PASSWORD } from "@/lib/config";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { t } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError("Enter both your email and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace("/(tabs)/care-plan");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Image source={require("../assets/logo.png")} style={styles.logo} />
          <Text style={styles.title}>{t("signIn")}</Text>
          <Text style={styles.subtitle}>
            Access your private care plan, reminders, and saved providers. Sessions are stored
            securely on-device via Android Keystore (`expo-secure-store`).
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              style={styles.input}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            style={styles.primaryBtn}
            disabled={submitting}
            onPress={() => void handleSubmit()}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>{t("signIn")}</Text>
            )}
          </Pressable>

          {/* Synthetic patient demo account only — admin credentials are never embedded */}
          <Pressable
            accessibilityRole="button"
            style={styles.outlineBtn}
            onPress={() => {
              setEmail(DEMO_PATIENT_EMAIL);
              setPassword(DEMO_PATIENT_PASSWORD);
              setError(null);
            }}
          >
            <Text style={styles.outlineBtnText}>{t("demoPatient")}</Text>
          </Pressable>

          <Pressable onPress={() => router.replace("/register")} style={styles.linkRow}>
            <Text style={styles.linkText}>New to Medilo? {t("createAccount")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },
  logo: { width: 72, height: 72, resizeMode: "contain", alignSelf: "center" },
  title: { fontSize: 22, fontWeight: "700", color: colors.foreground },
  subtitle: { fontSize: 13, lineHeight: 19, color: colors.mutedForeground },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  input: {
    minHeight: 46,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: colors.foreground,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: colors.white, fontSize: 15, fontWeight: "700" },
  outlineBtn: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineBtnText: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
  linkRow: { paddingVertical: 6, alignItems: "center" },
  linkText: { fontSize: 13, fontWeight: "600", color: colors.primary },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { fontSize: 13, color: colors.danger },
});
