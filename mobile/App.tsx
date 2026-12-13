import React, { useCallback, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { isRunningInExpoGo } from "expo";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StudyExplorerMobile } from "./src/components/StudyExplorerMobile";

SplashScreen.preventAutoHideAsync().catch(() => {});

if (!isRunningInExpoGo()) {
  SplashScreen.setOptions({
    duration: 400,
    fade: true,
  });
}

export default function App() {
  const hasHiddenSplash = useRef(false);

  const onLayoutRootView = useCallback(() => {
    if (hasHiddenSplash.current) {
      return;
    }
    hasHiddenSplash.current = true;
    SplashScreen.hide();
  }, []);

  return (
    <SafeAreaProvider>
      <View style={styles.root} onLayout={onLayoutRootView}>
        <StatusBar style="light" />
        <StudyExplorerMobile />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },
});
