import { AlertTriangle, Phone } from "lucide-react-native";
import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export function EmergencyBar() {
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      <View style={styles.textCol}>
        <View style={styles.titleRow}>
          <AlertTriangle size={14} color={colors.danger} />
          <Text style={styles.title}>{t("emergencyTitle")}</Text>
        </View>
        <Text style={styles.body}>{t("emergencyBody")}</Text>
      </View>
      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Call 108"
          style={styles.callBtn}
          onPress={() => Linking.openURL("tel:108")}
        >
          <Phone size={12} color={colors.white} />
          <Text style={styles.callText}>108</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Call 112"
          style={styles.callBtn}
          onPress={() => Linking.openURL("tel:112")}
        >
          <Phone size={12} color={colors.white} />
          <Text style={styles.callText}>112</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  textCol: { flex: 1, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { fontSize: 12, fontWeight: "700", color: colors.danger },
  body: { fontSize: 11, color: colors.foreground, lineHeight: 15 },
  buttons: { flexDirection: "row", gap: 6 },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.danger,
    paddingHorizontal: 10,
    minHeight: 36,
    borderRadius: 8,
  },
  callText: { fontSize: 12, fontWeight: "700", color: colors.white },
});
