import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { mobileApi } from "../src/lib/api";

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

      {helplines.map((h) => (
        <Pressable
          key={h.number}
          onPress={() => Linking.openURL(`tel:${h.number}`)}
          style={styles.helplineCard}
        >
          <View>
            <Text style={styles.helplineNum}>{h.number} — {h.label}</Text>
            <Text style={styles.helplineDesc}>{h.description}</Text>
          </View>
        </Pressable>
      ))}

      <Text style={styles.sectionTitle}>Nearby Hospitals</Text>
      {facilities.map((f) => (
        <View key={f.id} style={styles.facilityCard}>
          <Text style={styles.facilityName}>{f.name}</Text>
          <Text style={styles.facilityCity}>{f.city} · {f.phone}</Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => Linking.openURL(`tel:${f.phone}`)}
              style={styles.actionBtn}
            >
              <Text style={styles.actionText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                Linking.openURL(`https://www.openstreetmap.org/directions?to=${f.latitude}%2C${f.longitude}`)
              }
              style={styles.actionBtn}
            >
              <Text style={styles.actionText}>OSM Directions</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f7faf8" },
  content: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: "700", color: "#991b1b" },
  subtitle: { fontSize: 13, color: "#475569", marginBottom: 4 },
  helplineCard: {
    backgroundColor: "#fef2f2",
    borderColor: "#fca5a5",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  helplineNum: { fontSize: 16, fontWeight: "700", color: "#b91c1c" },
  helplineDesc: { fontSize: 12, color: "#7f1d1d", marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#0f172a", marginTop: 8 },
  facilityCard: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  facilityName: { fontSize: 15, fontWeight: "600", color: "#0f172a" },
  facilityCity: { fontSize: 12, color: "#475569" },
  row: { flexDirection: "row", gap: 10, marginTop: 4 },
  actionBtn: {
    backgroundColor: "#0f766e",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionText: { color: "#ffffff", fontSize: 12, fontWeight: "600" },
});
