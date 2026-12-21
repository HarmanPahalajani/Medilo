import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FadeInCard } from "@/components/FadeInCard";
import { mobileApi } from "@/lib/api";
import { colors } from "@/lib/theme";

interface Helpline {
  label: string;
  number: string;
  description: string;
}

interface Facility {
  id: string;
  name: string;
  city: string;
  phone: string;
  latitude: number;
  longitude: number;
}

export default function EmergencyScreen() {
  const [helplines, setHelplines] = useState<Helpline[]>([
    { label: "National Emergency", number: "112", description: "Unified emergency response" },
    { label: "Ambulance", number: "108", description: "Free 24x7 emergency ambulance" },
    { label: "Maternal & Child", number: "102", description: "Pregnancy & newborn transport" },
  ]);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  useEffect(() => {
    mobileApi
      .get<{ helplines: Helpline[]; facilities: Facility[] }>("/emergency")
      .then((res) => {
        setHelplines(res.data.helplines);
        setFacilities(res.data.facilities);
      })
      .catch(() => {
        // Offline fallback helplines remain visible
      });
  }, []);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Emergency SOS (112 / 108)</Text>
      <Text style={styles.subtitle}>
        Call 112 or 108 immediately for chest pain, severe breathlessness, or trauma.
      </Text>

      <View style={styles.grid}>
        {helplines.map((h) => (
          <FadeInCard key={h.number} style={styles.helplineCard}>
            <Text style={styles.helplineNum}>
              {h.number} — {h.label}
            </Text>
            <Text style={styles.helplineDesc}>{h.description}</Text>
            <Pressable
              onPress={() => Linking.openURL(`tel:${h.number}`)}
              style={styles.callBtn}
            >
              <Text style={styles.callBtnText}>Call {h.number}</Text>
            </Pressable>
          </FadeInCard>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Nearby Hospitals</Text>
      {facilities.map((f) => (
        <FadeInCard key={f.id} style={styles.facilityCard}>
          <Text style={styles.facilityName}>{f.name}</Text>
          <Text style={styles.facilityCity}>
            {f.city} · {f.phone}
          </Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => Linking.openURL(`tel:${f.phone}`)}
              style={styles.actionBtn}
            >
              <Text style={styles.actionText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                Linking.openURL(
                  `https://www.openstreetmap.org/directions?to=${f.latitude}%2C${f.longitude}`,
                )
              }
              style={styles.actionBtn}
            >
              <Text style={styles.actionText}>OSM Directions</Text>
            </Pressable>
          </View>
        </FadeInCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: "700", color: colors.dangerText },
  subtitle: { fontSize: 15, color: colors.inkSoft, marginBottom: 4 },
  grid: { gap: 10 },
  helplineCard: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  helplineNum: { fontSize: 17, fontWeight: "700", color: colors.dangerText },
  helplineDesc: { fontSize: 13, color: colors.dangerText },
  callBtn: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  callBtnText: { color: colors.white, fontSize: 16, fontWeight: "700" },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: colors.foreground, marginTop: 8 },
  facilityCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  facilityName: { fontSize: 16, fontWeight: "600", color: colors.foreground },
  facilityCity: { fontSize: 14, color: colors.mutedForeground },
  row: { flexDirection: "row", gap: 10, marginTop: 6 },
  actionBtn: {
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  actionText: { color: colors.white, fontSize: 14, fontWeight: "600" },
});
