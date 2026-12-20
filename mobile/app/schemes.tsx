import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { apiRequest } from "../src/lib/api";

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
      const res = await apiRequest<{ matches: SchemeMatch[] }>("/schemes/match", {
        method: "POST",
        body: JSON.stringify({
          ageYears: Number(age) || 35,
          isBplOrRationCardHolder: bpl,
        }),
      });
      setMatches(res.matches);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Govt Health Schemes</Text>
      <Text style={styles.subtitle}>
        Indicative PM-JAY, Vaya Vandana (70+), CGHS & ESIC screening.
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
        <View key={m.code} style={styles.card}>
          <Text style={styles.cardTitle}>{m.name}</Text>
          <Text style={styles.badge}>{m.eligibilityStatus.replace("_", " ")}</Text>
          {m.reasons.map((r) => (
            <Text key={r} style={styles.reason}>• {r}</Text>
          ))}
          <Pressable onPress={() => Linking.openURL(m.officialUrl)}>
            <Text style={styles.link}>Open official portal</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7faf8" },
  content: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: "700", color: "#0f172a" },
  subtitle: { fontSize: 13, color: "#475569" },
  input: {
    backgroundColor: "#ffffff",
    borderColor: "#cbd5e1",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  toggle: { paddingVertical: 8 },
  toggleText: { fontSize: 14, color: "#0f172a", fontWeight: "500" },
  primaryBtn: {
    backgroundColor: "#0f766e",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
  card: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  badge: { fontSize: 12, fontWeight: "600", color: "#0f766e", textTransform: "uppercase" },
  reason: { fontSize: 12, color: "#475569" },
  link: { fontSize: 13, color: "#0f766e", fontWeight: "600", marginTop: 4 },
});
