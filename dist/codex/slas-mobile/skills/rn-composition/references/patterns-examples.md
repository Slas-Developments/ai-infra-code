# Ejemplos largos de composición en React Native

Léelo al implementar uno de estos patrones. `useStyles(makeStyles)` abrevia el patrón de estilos por tema; `ThemeColors` es el tipo de tokens del proyecto.

---

## 1. Campo de fecha controlado

El valor es del padre; `isPickerOpen` es estado de UI efímero.

```tsx
type DateFieldProps = {
  label: string;
  value: string;                         // "YYYY-MM-DD"
  onChange: (value: string) => void;
  editable?: boolean;
  error?: string | null;
};

export function DateField({ label, value, onChange, editable = true, error }: DateFieldProps) {
  const styles = useStyles(makeStyles);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // useCallback necesario: en Android estos handlers abren el diálogo nativo
  const handleValueChange = useCallback(
    (_event: unknown, date: Date) => {
      setIsPickerOpen(false);            // iOS no lo cierra solo
      onChange(toIsoDate(date));
    },
    [onChange]
  );
  const handleDismiss = useCallback(() => setIsPickerOpen(false), []);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => {
          if (!editable) return;
          Keyboard.dismiss();
          setIsPickerOpen(true);
        }}
        style={[styles.input, !editable && styles.inputDisabled]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || "sin definir"}`}
        accessibilityState={{ disabled: !editable, expanded: isPickerOpen }}
      >
        <Text style={styles.inputText}>{value || "Seleccionar fecha"}</Text>
      </Pressable>

      {isPickerOpen ? (
        <DateTimePicker
          value={parseIsoDate(value) ?? new Date()}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onValueChange={handleValueChange}
          onDismiss={handleDismiss}
        />
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}
```

Verifica la API del picker en la versión instalada (`onValueChange` + `onDismiss` en versiones recientes; `onChange` en las antiguas).

---

## 2. Control Props: `useControllableState` + `SegmentedControl`

```ts
export function useControllableState<T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void
) {
  const [internal, setInternal] = useState(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
    },
    [isControlled, onChange]
  );

  return [current, setValue] as const;
}
```

```tsx
type SegmentOption<V extends string> = { label: string; value: V };

type SegmentedControlProps<V extends string> = {
  options: SegmentOption<V>[];
  value?: V;                             // presente = controlado
  defaultValue: V;
  onChange?: (value: V) => void;
};

export function SegmentedControl<V extends string>({
  options, value, defaultValue, onChange,
}: SegmentedControlProps<V>) {
  const styles = useStyles(makeStyles);
  const [current, setCurrent] = useControllableState(value, defaultValue, onChange);

  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const isSelected = option.value === current;
        return (
          <Pressable
            key={option.value}
            onPress={() => setCurrent(option.value)}
            style={[styles.segment, isSelected && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
          >
            <Text style={[styles.label, isSelected && styles.labelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Standalone:  <SegmentedControl options={statusOptions} defaultValue="all" />
// Controlado:  <SegmentedControl options={statusOptions} value={status} onChange={setStatus} defaultValue="all" />
```

---

## 3. Compound Components: tabs internas de una pantalla

```tsx
type TabsContextValue = { activeTab: string; setActiveTab: (id: string) => void };

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const context = useContext(TabsContext);
  if (!context) throw new Error("Tabs.* debe usarse dentro de <Tabs>.");
  return context;
}

export function Tabs({ defaultTab, children }: { defaultTab: string; children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const value = useMemo(() => ({ activeTab, setActiveTab }), [activeTab]);
  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
}

function TabsList({ children }: { children: React.ReactNode }) {
  const styles = useStyles(makeStyles);
  return <View style={styles.list} accessibilityRole="tablist">{children}</View>;
}

function Tab({ id, label }: { id: string; label: string }) {
  const styles = useStyles(makeStyles);
  const { activeTab, setActiveTab } = useTabsContext();
  const isSelected = activeTab === id;
  return (
    <Pressable
      onPress={() => setActiveTab(id)}
      accessibilityRole="tab"
      accessibilityState={{ selected: isSelected }}
      style={[styles.tab, isSelected && styles.tabActive]}
    >
      <Text style={[styles.tabLabel, isSelected && styles.tabLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function TabsPanel({ id, children }: { id: string; children: React.ReactNode }) {
  const { activeTab } = useTabsContext();
  return activeTab === id ? <View style={{ flex: 1 }}>{children}</View> : null;
}

Tabs.List = TabsList;
Tabs.Tab = Tab;
Tabs.Panel = TabsPanel;

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    list: { flexDirection: "row" },
    tab: { flex: 1, minHeight: 44, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
    tabActive: { borderBottomColor: theme.primary },
    tabLabel: { textAlign: "center", color: theme.textMuted },
    tabLabelActive: { color: theme.primary },
  });

// <Tabs defaultTab="details">
//   <Tabs.List>
//     <Tabs.Tab id="details" label="Datos" />
//     <Tabs.Tab id="notes" label="Notas" />
//   </Tabs.List>
//   <Tabs.Panel id="details"><DetailsForm /></Tabs.Panel>
//   <Tabs.Panel id="notes"><NotesForm /></Tabs.Panel>
// </Tabs>
```

Sin `useMemo` en el `value`, cada render del padre re-renderiza todos los consumidores.

---

## 4. Variantes de estilo: botón

```tsx
type ButtonVariant = "primary" | "secondary" | "tertiary" | "destructive";
type ButtonSize = "sm" | "md";

type AppButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;          // escape hatch, siempre al final
};

export function AppButton({
  label, onPress, variant = "primary", size = "md",
  loading = false, disabled = false, accessibilityLabel, style,
}: AppButtonProps) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const isBlocked = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isBlocked}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isBlocked, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        sizeStyles(styles)[size],
        variantStyles(styles)[variant],
        pressed && pressedStyles(styles)[variant],
        isBlocked && styles.blocked,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={labelColor(theme, variant)} />
      ) : (
        <Text style={[styles.label, { color: labelColor(theme, variant) }]}>{label}</Text>
      )}
    </Pressable>
  );
}

type ButtonStyles = ReturnType<typeof makeStyles>;

const sizeStyles = (s: ButtonStyles): Record<ButtonSize, ViewStyle> => ({ sm: s.sizeSm, md: s.sizeMd });
const variantStyles = (s: ButtonStyles): Record<ButtonVariant, ViewStyle> => ({
  primary: s.primary, secondary: s.secondary, tertiary: s.tertiary, destructive: s.destructive,
});
const pressedStyles = (s: ButtonStyles): Record<ButtonVariant, ViewStyle> => ({
  primary: s.primaryPressed, secondary: s.secondaryPressed,
  tertiary: s.tertiaryPressed, destructive: s.destructivePressed,
});

function labelColor(theme: ThemeColors, variant: ButtonVariant): string {
  if (variant === "primary") return theme.onPrimary;
  if (variant === "destructive") return StatusColors.onError;
  if (variant === "tertiary") return theme.primary;
  return theme.text;
}

const makeStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    base: { minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    sizeSm: { paddingHorizontal: 12 },   // nunca menos de 44 de alto
    sizeMd: { paddingHorizontal: 20 },
    primary: { backgroundColor: theme.primary },
    secondary: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
    tertiary: { backgroundColor: "transparent" },
    destructive: { backgroundColor: StatusColors.error },
    primaryPressed: { backgroundColor: theme.primaryPressed },
    secondaryPressed: { backgroundColor: theme.surfaceSecondary },
    tertiaryPressed: { backgroundColor: theme.primarySoft },
    destructivePressed: { backgroundColor: StatusColors.errorStrong },
    blocked: { opacity: 0.5 },
    label: { fontSize: 16, fontWeight: "600" },
  });
```

`StatusColors` representa la constante de colores de estado del proyecto y los nombres de tokens (`onPrimary`, `primaryPressed`) son ilustrativos: usa los reales del `project-profile`. Si el proyecto ya tiene un botón con variantes, extiéndelo en lugar de crear otro.
