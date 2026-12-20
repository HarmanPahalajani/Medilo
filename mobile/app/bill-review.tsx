import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { apiRequest } from "../src/lib/api";

export default function BillReviewScreen() {
  const [total, setTotal] = useState("18500");
  const [billText, setBillText] = useState("Consultation 800\nLab Test 3200\nProcedure 14500");
  const [status, setStatus] = useState<string | null>(null);

  const submitAudit = async () => {
    setStatus("Auditing...");
    try {
      const res = await apiRequest<{ extractedItems: unknown[]; piiScrubbed: boolean }>(
        "/bills/audit",
        {
          method: "POST",
          body: JSON.stringify({
            totalBilledInr: Number(total) || 0,
            rawText: billText,
            consentToAnonymizedShare: false,
          }),
        },
      );
      setStatus(`Saved audit (${res.extractedItems.length} items, PII scrubbed).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Sign in first to audit bills.");
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Bill Audit (PII-Scrubbed)</Text>
      <Text style={styles.subtitle}>
        Paste hospital bill line items to audit charges against indicative benchmarks.
      </Text>
      <TextInput
        value={total}
        onChangeText={setTotal}
        keyboardType="numeric"
        placeholder="Total billed INR"
        style={styles.input}
      />
      <TextInput
        value={billText}
        onChangeText={setBillText}
        multiline
        numberOfLines={5}
        style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]}
      />
      <Pressable onPress={submitAudit} style={styles.btn}>
        <Text style={styles.btnText}>Audit Bill</Text>
      </Pressable>
      {status && (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{status}</Text>
        </View>
      )}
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
    fontSize: 14,
  },
  btn: {
    backgroundColor: "#0f766e",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  btnText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
  notice: {
    backgroundColor: "#f1f5f9",
    padding: 12,
    borderRadius: 10,
  },
  noticeText: { fontSize: 13, color: "#0f172a" },
});
