import { Alert, Platform, type AlertButton } from "react-native";

/** react-native-web's Alert is a no-op; give the web preview a basic window.alert/confirm version. */
if (Platform.OS === "web" && typeof window !== "undefined") {
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const text = [title, message].filter(Boolean).join("\n\n");
    const actions = (buttons ?? []).filter((b) => b.style !== "cancel");
    if (actions.length <= 1) {
      if (!buttons?.length) window.alert(text);
      else if (window.confirm(text)) actions[0]?.onPress?.();
      return;
    }
    // several choices: prompt with numbered options
    const pick = window.prompt(`${text}\n\n${actions.map((b, i) => `${i + 1}. ${b.text}`).join("\n")}`);
    const i = Number(pick) - 1;
    if (actions[i]) actions[i].onPress?.();
  };
}
