import { useRouter } from "expo-router";
import { CheckSquare, Square } from "lucide-react-native";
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
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const { t } = useLanguage();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      setError("Enter your name, valid email, and a password of at least 8 characters.");
      return;
    }
    if (!consent) {
      setError("Please review and accept the privacy notice to create an account.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await register(fullName.trim(), email.trim().toLowerCase(), password);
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
          <Text style={styles.title}>{t("createAccount")}</Text>
          <Text style={styles.subtitle}>
            Your care plan stays private to your account. You can erase your care data or delete
            your account any time from Account.
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Full name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="e.g. Ananya Sharma"
              placeholderTextColor={colors.mutedForeground}
              style={styles.input}
            />
          </View>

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
            <Text style={styles.label}>Password (minimum 8 characters)</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Create a strong password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              style={styles.input}
            />
          </View>

          <Pressable
            onPress={() => setConsent((prev) => !prev)}
            style={styles.consentRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
          >
            {consent ? (
              <CheckSquare size={20} color={colors.primary} />
            ) : (
              <Square size={20} color={colors.mutedForeground} />
            )}
            <Text style={styles.consentText}>
              I understand Medilo provides indicative healthcare cost estimates (not medical advice)
              and consent to storing my care plan privately.
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={styles.primaryBtn}
            disabled={submitting}
            onPress={() => void handleSubmit()}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>{t("createAccount")}</Text>
            )}
          </Pressable>

          <Pressable onPress={() => router.replace("/login")} style={styles.linkRow}>
            <Text style={styles.linkText}>Already have an account? {t("signIn")}</Text>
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
  consentRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 4 },
  consentText: { flex: 1, fontSize: 12, lineHeight: 18, color: colors.inkSoft },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: colors.white, fontSize: 15, fontWeight: "700" },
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
