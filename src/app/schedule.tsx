import { ThemedView } from "@/components/themed-view";
import { StyleSheet, Text } from "react-native";

export default function ScheduleDisplay() {
  return (
    <ThemedView style={styles.container}>
      <Text style={styles.text}>Hello World</Text>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontSize: 32,
    fontWeight: "600",
  },
});