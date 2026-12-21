import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { FadeInCard } from "@/components/FadeInCard";
import { mobileApi } from "@/lib/api";
import { colors } from "@/lib/theme";

export default function BillReviewScreen() {
  const [total, setTotal] = useState("18500");
  const [billText, setBillText] = useState("Consultation 800\nLab Test 3200\nProcedure 14500");
  const [status, setStatus] = useState<string | null>(null);

  const submitAudit = async () => {
    setStatus("Auditing...");
    try {
      const res = await mobileApi.post<{ extractedItems: unknown[]; piiScrubbed: boolean }>(
        "/bills/audit",
        {
          totalBilledInr: Number(total) || 0,
          rawText: billText,
          consentToAnonymizedShare: false,
        },
      );
      setStatus(`Saved audit (${res.data.extractedItems.length} items, PII scrubbed).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Sign in first to audit bills.");
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Bill Audit (PII-Scrubbed)</Text>
      <Text style={styles.subtitle}>
        Paste hospital bill line items to check charges against indicative benchmarks.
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
        style={[styles.input, { minHeight: 120, paddingVertical: 12, textAlignVertical: "top" }]}
      />
      <Pressable onPress={submitAudit} style={styles.btn}>
        <Text style={styles.btnText}>Audit Bill</Text>
      </Pressable>
      {status && (
        <FadeInCard style={styles.notice}>
          <Text style={styles.noticeText}>{status}</Text>
        </FadeInCard>
      )}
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
  btn: {
    minHeight: 48,
    justifyContent: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  btnText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  notice: {
    backgroundColor: colors.primarySoft,
    padding: 14,
    borderRadius: 12,
  },
  noticeText: { fontSize: 14, color: colors.foreground },
});
