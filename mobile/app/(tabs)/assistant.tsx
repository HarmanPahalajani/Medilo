import { Send } from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { EmergencyBar } from "@/components/EmergencyBar";
import { errorMessage, mobileApi } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import type { AssistantReply, GuideResponse } from "@/lib/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  emergency?: boolean;
}

const EMERGENCY_PATTERN =
  /chest pain|heart attack|stroke|heavy bleeding|breathless|unconscious|seizure|self-harm|suicide|सीने में दर्द|सांस नहीं|खून बह/i;

export default function AssistantScreen() {
  const { lang, t } = useLanguage();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        lang === "hi"
          ? "नमस्ते! मैं इलाज के खर्च, जांच और सही विभाग समझने में मदद कर सकता हूँ। मैं बीमारी का निदान या दवा नहीं बताता।"
          : "Hello! Ask about typical treatment components, which department to visit, or questions to ask a hospital. I do not diagnose or prescribe.",
    },
  ]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = { id: String(Date.now()), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    // Instant client-side emergency safety guardrail before any network wait
    if (EMERGENCY_PATTERN.test(text)) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-er`,
          role: "assistant",
          emergency: true,
          content:
            lang === "hi"
              ? "यह एक मेडिकल इमरजेंसी हो सकती है। तुरंत 108 या 112 पर कॉल करें या नजदीकी आपातकालीन अस्पताल जाएं। ऐप के जवाब का इंतजार न करें।"
              : "This could be a medical emergency. Call 108 or 112 immediately, or go to the nearest hospital emergency department. Do not wait for an app response.",
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const history = [...messages, userMsg]
        .filter((m) => m.id !== "welcome")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await mobileApi.post<AssistantReply>("/assistant", {
        messages: history,
        language: lang,
      });

      let replyText = res.data.answer;
      if (res.data.mode === "unavailable") {
        // Fallback to deterministic rule-based navigation guide
        const guide = await mobileApi.post<GuideResponse>("/guide", { query: text });
        const lines = [
          guide.data.matched.length > 0
            ? `Related treatments: ${guide.data.matched.map((m) => m.name).join(", ")}`
            : "Here are helpful next steps:",
          ...guide.data.steps.map((s) => `• ${s}`),
        ];
        replyText = lines.join("\n");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-reply`,
          role: "assistant",
          emergency: res.data.emergencyNotice,
          content: replyText,
        },
      ]);
    } catch (cause) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: "assistant",
          content: `${errorMessage(cause)} For emergencies in India, call 108 or 112.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.topPad}>
        <EmergencyBar />
      </View>
      <ScrollView style={styles.messages} contentContainerStyle={styles.messagesContent}>
        {messages.map((msg) => (
          <View
            key={msg.id}
            style={[
              styles.bubble,
              msg.role === "user" ? styles.userBubble : styles.assistantBubble,
              msg.emergency && styles.emergencyBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                msg.role === "user" && styles.userBubbleText,
                msg.emergency && styles.emergencyText,
              ]}
            >
              {msg.content}
            </Text>
          </View>
        ))}
        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Checking safe care guide…</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={t("guidePlaceholder")}
          placeholderTextColor={colors.mutedForeground}
          multiline
          maxLength={400}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("guideSend")}
          style={styles.sendBtn}
          onPress={sendMessage}
          disabled={loading}
        >
          <Send size={18} color={colors.white} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topPad: { paddingHorizontal: 16, paddingTop: 12 },
  messages: { flex: 1 },
  messagesContent: { padding: 16, gap: 10 },
  bubble: {
    maxWidth: "88%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userBubble: { alignSelf: "flex-end", backgroundColor: colors.primary },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emergencyBubble: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  bubbleText: { fontSize: 14, lineHeight: 20, color: colors.foreground },
  userBubbleText: { color: colors.white },
  emergencyText: { color: colors.danger, fontWeight: "600" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  loadingText: { fontSize: 13, color: colors.mutedForeground },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.foreground,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
