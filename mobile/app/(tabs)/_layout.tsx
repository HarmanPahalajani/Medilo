import { Tabs } from "expo-router";
import {
  Calculator,
  CalendarCheck,
  Hospital,
  MessageCircleHeart,
  UserCircle2,
} from "lucide-react-native";
import React from "react";
import { Image, Text, View } from "react-native";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function TabsLayout() {
  const { t } = useLanguage();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          minHeight: 60,
          paddingBottom: 6,
          paddingTop: 4,
        },
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontWeight: "700" },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabProviders"),
          headerTitle: () => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Image
                source={require("../../assets/logo-mark.png")}
                style={{ width: 28, height: 28, resizeMode: "contain" }}
              />
              <Text style={{ fontSize: 18, fontWeight: "700", color: colors.foreground }}>
                Medilo
              </Text>
            </View>
          ),
          tabBarIcon: ({ color, size }) => <Hospital color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="estimator"
        options={{
          title: t("tabEstimate"),
          tabBarIcon: ({ color, size }) => <Calculator color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="assistant"
        options={{
          title: t("tabGuide"),
          tabBarIcon: ({ color, size }) => <MessageCircleHeart color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="care-plan"
        options={{
          title: t("tabCarePlan"),
          tabBarIcon: ({ color, size }) => <CalendarCheck color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t("tabAccount"),
          tabBarIcon: ({ color, size }) => <UserCircle2 color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
