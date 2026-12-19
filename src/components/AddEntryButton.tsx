import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { ThemedText } from "./themed-text";

interface onNewEntryProps {
  onNewEntry: (value: boolean) => void;
}

export function AddEntryButton({ onNewEntry }: onNewEntryProps) {
  const [pressed, setPressed] = useState(false);

  const handlePress = async () => {
    setPressed(true);
    onNewEntry(true);
  };

  return (
    <Pressable
      style={({ pressed: p }) => [styles.button, p && styles.buttonPressed]}
      onPress={handlePress}
    >
      <ThemedText style={styles.label}>Add New Entry</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    backgroundColor: "#2563EB",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: {
    backgroundColor: "#1D4ED8",
    transform: [{ scale: 0.97 }],
  },
  label: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
});

export default AddEntryButton;