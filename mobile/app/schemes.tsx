import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { FadeInCard } from "@/components/FadeInCard";
import { mobileApi } from "@/lib/api";
import { colors } from "@/lib/theme";

interface SchemeMatch {
  code: string;
  name: string;
  eligibilityStatus: string;
  officialUrl: string;
  reasons: string[];
}

export default function SchemesScreen() {
  const [age, setAge] = useState("65");
  const [bpl, setBpl] = useState(false);
  const [matches, setMatches] = useState<SchemeMatch[]>([]);
  const [loading, setLoading] = useState(false);

  const checkSchemes = async () => {
    setLoading(true);
    try {
      const res = await mobileApi.post<{ matches: SchemeMatch[] }>("/schemes/match", {
        ageYears: Number(age) || 35,
        isBplOrRationCardHolder: bpl,
      });
      setMatches(res.data.matches);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Govt Health Schemes</Text>
      <Text style={styles.subtitle}>
        Check which government health schemes your family can use.
      </Text>

      <TextInput
        value={age}
        onChangeText={setAge}
        keyboardType="numeric"
        placeholder="Age in years"
        style={styles.input}
      />

      <Pressable onPress={() => setBpl((v) => !v)} style={styles.toggle}>
        <Text style={styles.toggleText}>
          {bpl ? "[✓] BPL / Ration card holder" : "[ ] BPL / Ration card holder"}
        </Text>
      </Pressable>

      <Pressable onPress={checkSchemes} style={styles.primaryBtn}>
        <Text style={styles.primaryBtnText}>{loading ? "Checking..." : "Check Eligibility"}</Text>
      </Pressable>

      {matches.map((m) => (
        <FadeInCard key={m.code} style={styles.card}>
          <Text style={styles.cardTitle}>{m.name}</Text>
          <Text style={styles.badge}>{m.eligibilityStatus.replace("_", " ")}</Text>
          {m.reasons.map((r) => (
            <Text key={r} style={styles.reason}>
              • {r}
            </Text>
          ))}
          <Pressable onPress={() => Linking.openURL(m.officialUrl)} style={styles.linkBtn}>
            <Text style={styles.link}>Open official portal</Text>
          </Pressable>
        </FadeInCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: "700", color: colors.foreground },
  subtitle: { fontSize: 15, color: colors.inkSoft },
  input: {
    minHeight: 48,
    backgroundColor: colors.card,
    borderColor: colors.input,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.foreground,
  },
  toggle: { minHeight: 44, justifyContent: "center" },
  toggleText: { fontSize: 15, color: colors.foreground, fontWeight: "500" },
  primaryBtn: {
    minHeight: 48,
    justifyContent: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  badge: { fontSize: 12, fontWeight: "600", color: colors.primary, textTransform: "uppercase" },
  reason: { fontSize: 14, color: colors.inkSoft },
  linkBtn: { minHeight: 44, justifyContent: "center" },
  link: { fontSize: 14, color: colors.primary, fontWeight: "600" },
});
