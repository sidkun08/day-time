import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
interface LazyButtonProps {
  onContinue: (value: boolean) => void;
}

export function LazyButton({ onContinue }: LazyButtonProps) {
  const [pressed, setPressed] = useState(false);
  const router = useRouter();
  const sendData = async () => {
    const response = await fetch("http://10.0.0.13:8080/s", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ continued: false }),
    });

    const result = await response.json();
    console.log(result);
  };

  const handlePress = async () => {
    setPressed(true);
    onContinue(false);
    await sendData();
    router.push("/schedule")
  };

  return (
    <Pressable
      style={({ pressed: p }) => [styles.button, p && styles.buttonPressed]}
      onPress={handlePress}
    >
      <Text style={styles.label}>Lazy Day</Text>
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

export default LazyButton;