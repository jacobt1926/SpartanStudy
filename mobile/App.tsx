import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StudyExplorerMobile } from "./src/components/StudyExplorerMobile";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <StudyExplorerMobile />
    </SafeAreaProvider>
  );
}
