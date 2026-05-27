import { useRouter } from 'expo-router';
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

interface ProdButtonProps {
  onContinue: (value: boolean) => void;
}

export function ProdButton({ onContinue }: ProdButtonProps) {
  const router = useRouter();
  const [pressed, setPressed] = useState(false);
  const sendData = async () => {
    const response = await fetch("http://10.0.0.13:8080/productive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ continued: true }),
    });

    const result = await response.json();
    console.log(result);
  };

  const handlePress = async () => {
    setPressed(true);
    onContinue(true);
    await sendData();
    router.push("/schedule")
  };

  return (
    <Pressable
      style={({ pressed: p }) => [styles.button, p && styles.buttonPressed]}
      onPress={handlePress}
    >
      <Text style={styles.label}>Productive Day</Text>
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

export default ProdButton;