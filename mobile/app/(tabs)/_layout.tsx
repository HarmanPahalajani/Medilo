import { Link, Tabs } from "expo-router";
import {
  Calculator,
  CalendarCheck,
  Hospital,
  Menu,
  Phone,
} from "lucide-react-native";
import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useLanguage } from "@/lib/i18n";
import { colors } from "@/lib/theme";

function SosHeaderButton() {
  return (
    <Link href="/emergency" asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Emergency SOS 108 and 112"
        style={{
          marginRight: 12,
          minHeight: 44,
          minWidth: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          backgroundColor: colors.dangerSoft,
          borderColor: colors.danger,
          borderWidth: 1,
          borderRadius: 9999,
          paddingHorizontal: 12,
        }}
      >
        <Phone color={colors.danger} size={16} />
        <Text style={{ color: colors.dangerText, fontSize: 13, fontWeight: "700" }}>
          SOS
        </Text>
      </Pressable>
    </Link>
  );
}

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
          minHeight: 62,
          paddingBottom: 6,
          paddingTop: 4,
        },
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontWeight: "700" },
        headerShadowVisible: false,
        headerRight: () => <SosHeaderButton />,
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
              <Text style={{ fontSize: 18, fontWeight: "700", color: colors.primary }}>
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
        name="care-plan"
        options={{
          title: t("tabCarePlan"),
          tabBarIcon: ({ color, size }) => <CalendarCheck color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "More",
          tabBarIcon: ({ color, size }) => <Menu color={color} size={size} />,
        }}
      />
      <Tabs.Screen name="assistant" options={{ href: null }} />
      <Tabs.Screen name="account" options={{ href: null }} />
    </Tabs>
  );
}
