import { Link } from "expo-router";
import {
  FileSpreadsheet,
  MessageCircleHeart,
  Phone,
  ShieldCheck,
  UserCircle2,
} from "lucide-react-native";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors } from "@/lib/theme";

const MORE_ITEMS = [
  {
    href: "/schemes",
    title: "Govt schemes",
    subtitle: "Check PM-JAY, Vaya Vandana 70+, CGHS & ESIC",
    icon: ShieldCheck,
  },
  {
    href: "/(tabs)/assistant",
    title: "Care guide",
    subtitle: "Safe symptom navigation & appointment prep",
    icon: MessageCircleHeart,
  },
  {
    href: "/bill-review",
    title: "Bill audit",
    subtitle: "Check hospital bill items with PII scrubbing",
    icon: FileSpreadsheet,
  },
  {
    href: "/emergency",
    title: "Emergency SOS",
    subtitle: "108 / 112 helplines and nearby hospitals",
    icon: Phone,
  },
  {
    href: "/(tabs)/account",
    title: "Account & privacy",
    subtitle: "Sign in, language toggle & data controls",
    icon: UserCircle2,
  },
] as const;

export default function MoreTabScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>More Medilo tools</Text>
      <View style={styles.list}>
        {MORE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href as never} asChild>
              <Pressable style={styles.card}>
                <View style={styles.iconBox}>
                  <Icon color={colors.primary} size={20} />
                </View>
                <View style={styles.textCol}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.subtitle}>{item.subtitle}</Text>
                </View>
              </Pressable>
            </Link>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 20, fontWeight: "700", color: colors.foreground },
  list: { gap: 10 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: "600", color: colors.foreground },
  subtitle: { fontSize: 13, color: colors.mutedForeground },
});
