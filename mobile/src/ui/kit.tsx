import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView,
  StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateLabel, isoOf, monthLabel, todayISO } from '../lib/format';
import type { PickedFile } from '../lib/society';
import { Icon, IconName } from './Icon';
import { C, F, R, T } from './theme';

export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

/* ---------- Screens ---------- */

export function Screen({ children, title, subtitle, back, right, onRefresh, scroll = true, pad = true }: {
  children: ReactNode; title?: string; subtitle?: string; back?: boolean; right?: ReactNode;
  onRefresh?: () => Promise<any>; scroll?: boolean; pad?: boolean;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const pull = useCallback(async () => { if (!onRefresh) return; setRefreshing(true); try { await onRefresh(); } finally { setRefreshing(false); } }, [onRefresh]);
  const head = (title || back) ? <Header title={title} subtitle={subtitle} back={back} right={right} /> : null;
  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
      {head}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[pad && s.pad, { paddingBottom: 40 }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={C.brand} colors={[C.brand]} /> : undefined}
        >{children}</ScrollView>
      ) : <View style={[{ flex: 1 }, pad && s.pad]}>{children}</View>}
    </SafeAreaView>
  );
}

export function Header({ title, subtitle, back, right }: { title?: string; subtitle?: string; back?: boolean; right?: ReactNode }) {
  return (
    <View style={s.header}>
      {back && (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={s.backBtn}>
          <Icon name="back" size={22} color={C.ink} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        {title ? <Text style={back ? T.h2 : T.title} numberOfLines={1}>{title}</Text> : null}
        {subtitle ? <Text style={[T.small, { marginTop: 2 }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/* ---------- Surfaces ---------- */

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) return <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }, style]}>{children}</Pressable>;
  return <View style={[s.card, style]}>{children}</View>;
}

export function Section({ title, action, children, style }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 22 }, style]}>
      {(title || action) && <View style={s.sectionHead}><Text style={T.h2}>{title}</Text>{action}</View>}
      {children}
    </View>
  );
}

export function Row({ icon, title, detail, right, onPress, last, tone }: {
  icon?: IconName; title: string; detail?: string; right?: ReactNode; onPress?: () => void; last?: boolean; tone?: string;
}) {
  const body = (
    <View style={[s.row, !last && s.rowLine]}>
      {icon && <View style={[s.rowIcon, tone ? { backgroundColor: tone } : null]}><Icon name={icon} size={20} color={C.brand} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={T.bodyStrong}>{title}</Text>
        {detail ? <Text style={[T.small, { marginTop: 1 }]}>{detail}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron" size={18} color={C.ink3} /> : null)}
    </View>
  );
  return onPress ? <Pressable onPress={() => { tap(); onPress(); }} android_ripple={{ color: C.brandSoft }}>{body}</Pressable> : body;
}

export function Empty({ icon = 'list', title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}><Icon name={icon} size={26} color={C.brand} /></View>
      <Text style={[T.h3, { textAlign: 'center' }]}>{title}</Text>
      {children ? <Text style={[T.small, { textAlign: 'center', marginTop: 4 }]}>{children}</Text> : null}
    </View>
  );
}

export function Note({ children, tone = 'info', action }: { children: ReactNode; tone?: 'info' | 'warn' | 'good' | 'bad'; action?: ReactNode }) {
  const bg = { info: C.brandSoft, warn: C.warnSoft, good: C.goodSoft, bad: C.badSoft }[tone];
  const fg = { info: C.brandDeep, warn: C.warn, good: C.good, bad: C.bad }[tone];
  return (
    <View style={[s.note, { backgroundColor: bg }]}>
      <Text style={[T.small, { color: fg, flex: 1 }]}>{children}</Text>
      {action}
    </View>
  );
}

/* ---------- Status ---------- */

const BADGE: Record<string, [string, string, string]> = {
  verified: ['Verified', C.goodSoft, C.good], marked: ['Awaiting check', C.warnSoft, C.warn], rejected: ['Not received', C.badSoft, C.bad],
  unpaid: ['Not paid', '#EEF1F4', C.ink2], approved: ['Approved', C.goodSoft, C.good], pending: ['Waiting approval', C.warnSoft, C.warn],
  open: ['Open', C.infoSoft, C.info], in_progress: ['In progress', C.warnSoft, C.warn], resolved: ['Resolved', C.goodSoft, C.good], closed: ['Closed', '#EEF1F4', C.ink2],
  trial: ['Free trial', C.infoSoft, C.info], active: ['Paid', C.goodSoft, C.good], read_only: ['Read-only', C.badSoft, C.bad], admin: ['Admin', C.brandSoft, C.brand],
};
export function Badge({ status, label }: { status: string; label?: string }) {
  const [text, bg, fg] = BADGE[status] || [status, '#EEF1F4', C.ink2];
  return <View style={[s.badge, { backgroundColor: bg }]}><Text style={[s.badgeText, { color: fg }]}>{label || text}</Text></View>;
}

/* ---------- Buttons ---------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'good' | 'light' | 'inverse' | 'onBrand';
export function Button({ title, onPress, variant = 'primary', icon, busy, disabled, small, style }: {
  title: string; onPress?: () => void | Promise<void>; variant?: Variant; icon?: IconName; busy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const v = {
    primary: [C.brand, '#FFFFFF', C.brand], secondary: [C.surface, C.ink, C.line], ghost: ['transparent', C.brand, 'transparent'],
    danger: [C.surface, C.bad, '#F0C9C9'], good: [C.good, '#FFFFFF', C.good], light: ['rgba(255,255,255,0.16)', '#FFFFFF', 'rgba(255,255,255,0.28)'],
    inverse: ['#FFFFFF', C.brand, '#FFFFFF'], onBrand: ['transparent', '#FFFFFF', 'transparent'],
  }[variant];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off} onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: v[0], borderColor: v[2] }, pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] }, off && { opacity: 0.55 }, style]}
    >
      {busy ? <ActivityIndicator color={v[1]} /> : (
        <>
          {icon && <Icon name={icon} size={small ? 16 : 19} color={v[1]} />}
          <Text style={[s.btnText, small && { fontSize: 14 }, { color: v[1] }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/* ---------- Forms ---------- */

export function Field({ label, hint, error, optional, style, ...props }: TextInputProps & { label: string; hint?: string; error?: string; optional?: boolean; style?: StyleProp<ViewStyle> }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      <Text style={s.fieldLabel}>{label}{optional ? <Text style={{ fontFamily: F.regular, color: C.ink3 }}> (optional)</Text> : null}</Text>
      <TextInput
        placeholderTextColor={C.ink3}
        {...props}
        onFocus={(e) => { setFocus(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); props.onBlur?.(e); }}
        style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 }, focus && { borderColor: C.brand }, !!error && { borderColor: C.bad }]}
      />
      {error ? <Text style={[T.small, { color: C.bad, marginTop: 4 }]}>{error}</Text> : hint ? <Text style={[T.small, { color: C.ink3, marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
}

export function FormError({ children }: { children?: string }) {
  if (!children) return null;
  return <View style={[s.note, { backgroundColor: C.badSoft, marginBottom: 14 }]}><Icon name="alert" size={18} color={C.bad} /><Text style={[T.small, { color: C.bad, flex: 1 }]}>{children}</Text></View>;
}

export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <View style={s.seg}>
      {options.map(([v, l]) => (
        <Pressable key={v} onPress={() => { tap(); onChange(v); }} style={[s.segItem, value === v && s.segOn]} accessibilityRole="radio" accessibilityState={{ selected: value === v }}>
          <Text style={[T.smallStrong, { color: value === v ? C.ink : C.ink2 }]} numberOfLines={1}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Chips({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {options.map(([v, l]) => (
        <Pressable key={v} onPress={() => { tap(); onChange(v); }} style={[s.chip, value === v && s.chipOn]}>
          <Text style={[T.smallStrong, { color: value === v ? '#FFFFFF' : C.ink2 }]}>{l}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Recent months first, for picking which month a screen shows. */
export function MonthChips({ value, months, onChange }: { value: string; months: string[]; onChange: (m: string) => void }) {
  const opts = months.slice().reverse().map((m) => [m, monthLabel(m)] as [string, string]);
  return <Chips value={value} options={opts} onChange={onChange} />;
}

export function DateField({ label, value, onChange, max }: { label: string; value: string; onChange: (iso: string) => void; max?: string }) {
  const [iosOpen, setIosOpen] = useState(false);
  const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  if (Platform.OS === 'web') return <Field label={label} value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" />;
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: toDate(value), mode: 'date', maximumDate: max ? toDate(max) : undefined, onValueChange: (_e, d) => onChange(isoOf(d)) });
    } else setIosOpen(true);
  };
  const quick: [string, string][] = [[todayISO(), 'Today'], [isoOf(new Date(Date.now() - 86400000)), 'Yesterday']];
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={open} style={[s.input, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <Icon name="calendar" size={18} color={C.ink2} /><Text style={T.body}>{dateLabel(value)}</Text>
        </Pressable>
        {quick.filter(([v]) => v !== value).slice(0, 1).map(([v, l]) => <Button key={v} title={l} variant="secondary" small onPress={() => onChange(v)} />)}
      </View>
      {iosOpen && (
        <DateTimePicker value={toDate(value)} mode="date" display="inline" maximumDate={max ? toDate(max) : undefined}
          onValueChange={(_e, d) => { onChange(isoOf(d)); setIosOpen(false); }} onDismiss={() => setIosOpen(false)} />
      )}
    </View>
  );
}

/** Choose a photo from the gallery or take one with the camera. */
export function PhotoField({ label, value, onChange, optional, hint }: { label: string; value: PickedFile | null; onChange: (f: PickedFile | null) => void; optional?: boolean; hint?: string }) {
  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: false };
    if (camera) {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) { Alert.alert('Camera not allowed', 'Allow Tierbridge to use the camera in your phone’s settings, or choose a photo instead.'); return; }
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets[0]) onChange({ uri: r.assets[0].uri, mimeType: r.assets[0].mimeType, name: r.assets[0].fileName });
  };
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.fieldLabel}>{label}{optional ? <Text style={{ fontFamily: F.regular, color: C.ink3 }}> (optional)</Text> : null}</Text>
      {value ? (
        <View style={s.photo}>
          <Image source={{ uri: value.uri }} style={{ width: 64, height: 64, borderRadius: 10 }} contentFit="cover" />
          <Text style={[T.small, { flex: 1 }]}>Photo added</Text>
          <Button title="Remove" variant="ghost" small onPress={() => onChange(null)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Choose photo" icon="file" variant="secondary" onPress={() => pick(false)} style={{ flex: 1 }} />
          {Platform.OS !== 'web' && <Button title="Camera" icon="camera" variant="secondary" onPress={() => pick(true)} style={{ flex: 1 }} />}
        </View>
      )}
      {hint ? <Text style={[T.small, { color: C.ink3, marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
}

/* ---------- Sheets ---------- */

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.sheetBack}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ maxHeight: '92%' }}>
          <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={s.grab} />
            <View style={s.sheetHead}>
              <Text style={[T.h2, { flex: 1 }]}>{title}</Text>
              <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" style={s.closeBtn}><Icon name="x" size={18} color={C.ink2} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }}>{children}</ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** Shows a stored photo or bill full screen. */
export function FileButton({ path, label, getUrl }: { path?: string | null; label: string; getUrl: (p: string) => Promise<string> }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!path) return null;
  const isPdf = path.endsWith('.pdf');
  const open = async () => {
    setBusy(true);
    try {
      const u = await getUrl(path);
      if (isPdf) { const WB = await import('expo-web-browser'); await WB.openBrowserAsync(u); } else setUrl(u);
    } catch { Alert.alert('Couldn’t open the file', 'Check your connection and try again.'); } finally { setBusy(false); }
  };
  return (
    <>
      <Button title={label} icon="file" variant="secondary" small busy={busy} onPress={open} />
      <Modal visible={!!url} transparent animationType="fade" onRequestClose={() => setUrl(null)}>
        <Pressable style={s.viewer} onPress={() => setUrl(null)}>
          {url && <Image source={{ uri: url }} style={{ width: '100%', height: '80%' }} contentFit="contain" />}
          <Text style={[T.small, { color: '#FFFFFF', marginTop: 12 }]}>Tap anywhere to close</Text>
        </Pressable>
      </Modal>
    </>
  );
}

export function confirm(title: string, message: string, ok: string, destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

/* ---------- Toast ---------- */

const ToastCtx = createContext<(msg: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const y = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string, bad = false) => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(bad ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success).catch(() => {});
    setMsg({ text, bad });
    Animated.spring(y, { toValue: 1, useNativeDriver: Platform.OS !== 'web' }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(y, { toValue: 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start(() => setMsg(null)), 2600);
  }, [y]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <Animated.View pointerEvents="none" style={[s.toast, { bottom: insets.bottom + 84, backgroundColor: msg.bad ? C.bad : C.ink, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
          <Icon name={msg.bad ? 'alert' : 'check'} size={18} color="#FFFFFF" />
          <Text style={[T.bodyStrong, { color: '#FFFFFF', flex: 1 }]}>{msg.text}</Text>
        </Animated.View>
      )}
    </ToastCtx.Provider>
  );
}

/** Runs an async action with a busy flag and shows its error as a toast. */
export function useRun() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e: any) { const { friendly } = await import('../lib/supabase'); toast(friendly(e), true); } finally { setBusy(false); }
  }, [toast]);
  return { busy, run };
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { paddingHorizontal: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 12, minHeight: 56 },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: R.md },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: R.pill },
  badgeText: { fontFamily: F.semibold, fontSize: 12, lineHeight: 16 },
  btn: { minHeight: 50, borderRadius: R.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  btnSmall: { minHeight: 38, paddingHorizontal: 12, borderRadius: 11 },
  btnText: { fontFamily: F.bold, fontSize: 16 },
  fieldLabel: { ...T.label, marginBottom: 6 },
  input: { minHeight: 50, borderWidth: 1, borderColor: C.line, borderRadius: R.md, backgroundColor: C.surface, paddingHorizontal: 14, fontFamily: F.medium, fontSize: 16, color: C.ink },
  seg: { flexDirection: 'row', backgroundColor: '#E5EAEE', borderRadius: 12, padding: 3, marginBottom: 14 },
  segItem: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10 },
  segOn: { backgroundColor: C.surface, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.brand, borderColor: C.brand },
  photo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  sheetBack: { flex: 1, backgroundColor: 'rgba(10,25,35,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 8 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#CBD5DC', marginBottom: 6 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E5EAEE', alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  toast: { position: 'absolute', left: 18, right: 18, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderRadius: R.md },
});
