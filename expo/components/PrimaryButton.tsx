import { type SFSymbol, SymbolView } from "expo-symbols";
import { Pressable, Text } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** The screen's one main action, in the bars' yellow. */
export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  className,
}: {
  label: string;
  icon?: SFSymbol;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-[54px] flex-row items-center justify-center gap-stack rounded-full bg-primary px-margin active:opacity-80",
        disabled && "opacity-40",
        className,
      )}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={20} tintColor={c.primaryForeground} /> : null}
      <Text className="text-[17px] font-semibold text-primary-foreground">{label}</Text>
    </Pressable>
  );
}
