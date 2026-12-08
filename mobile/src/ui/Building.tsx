import { Pressable, StyleSheet, Text, View } from 'react-native';
import { monthLabel } from '../lib/format';
import { useSociety } from '../lib/society';
import { C, F, T } from './theme';

// The building at night: each flat is a window, lit gold once its maintenance is paid.
const LOOK: Record<string, { bg: string; fg: string; border?: string; word: string }> = {
  verified: { bg: C.lit, fg: C.litInk, word: 'Paid' },
  marked: { bg: '#FBEFD0', fg: '#5C3D05', border: '#B07A12', word: 'Checking' },
  rejected: { bg: '#4A2A2E', fg: '#F3C6C6', word: 'Not received' },
  unpaid: { bg: C.dark, fg: '#AEBCC9', word: 'Not paid' },
};

export function Building({ month, onFlat }: { month: string; onFlat?: (unitId: string) => void }) {
  const s = useSociety();
  const blocks = s.blocks.length ? s.blocks : [{ id: null, name: '' }];
  return (
    <View accessible accessibilityLabel={`Payment status of every flat for ${monthLabel(month, true)}`}>
      {blocks.map((b: any) => {
        const units = s.units.filter((u) => !b.id || u.block_id === b.id);
        const floors = Array.from(new Set(units.map((u) => u.floor))).sort((a, c) => c - a);
        return (
          <View key={b.id || 'all'} style={st.facade}>
            {blocks.length > 1 && <Text style={st.block}>{b.name}</Text>}
            {floors.map((f) => (
              <View key={f} style={st.floor}>
                <Text style={st.floorNo}>{f === 0 ? 'G' : `F${f}`}</Text>
                {units.filter((u) => u.floor === f).map((u) => {
                  const look = LOOK[s.statusOf(u.id, month)] || LOOK.unpaid;
                  const mine = u.id === s.me?.unit_id;
                  return (
                    <Pressable key={u.id} onPress={onFlat ? () => onFlat(u.id) : undefined}
                      style={[st.win, { backgroundColor: look.bg }, look.border && { borderWidth: 1.5, borderStyle: 'dashed', borderColor: look.border }, mine && st.mine]}>
                      <Text style={[st.num, { color: look.fg }]} numberOfLines={1}>{u.number}</Text>
                      <Text style={[st.word, { color: look.fg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{look.word}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        );
      })}
      <View style={st.legend}>
        {[['verified', 'Paid'], ['marked', 'Awaiting check'], ['unpaid', 'Not paid']].map(([k, l]) => (
          <View key={k} style={st.key}><View style={[st.swatch, { backgroundColor: LOOK[k].bg }, LOOK[k].border && { borderWidth: 1.5, borderStyle: 'dashed', borderColor: LOOK[k].border }]} /><Text style={T.small}>{l}</Text></View>
        ))}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  facade: { backgroundColor: '#1B2A36', borderRadius: 16, padding: 10, gap: 6, marginBottom: 8 },
  block: { fontFamily: F.bold, color: '#DCE5EC', fontSize: 13, marginBottom: 2, marginLeft: 2 },
  floor: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  floorNo: { width: 22, fontFamily: F.semibold, fontSize: 11, color: '#8FA1B1' },
  win: { flex: 1, minHeight: 46, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 5, justifyContent: 'center' },
  mine: { borderWidth: 2, borderColor: '#FFFFFF', borderStyle: 'solid' },
  num: { fontFamily: F.bold, fontSize: 14 },
  word: { fontFamily: F.medium, fontSize: 10.5, marginTop: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 4 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
});
