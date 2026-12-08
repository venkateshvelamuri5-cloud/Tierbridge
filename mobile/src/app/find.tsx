import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSession } from '../lib/session';
import { publicDb } from '../lib/supabase';
import { Icon } from '../ui/Icon';
import { Card, Empty, Row, Screen } from '../ui/kit';
import { C, F, R, T } from '../ui/theme';

type Hit = { slug: string; name: string; city: string; flats: number };

export default function Find() {
  const { chooseSociety } = useSession();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); setErr(''); return; }
    const n = ++seq.current;
    setBusy(true);
    const t = setTimeout(async () => {
      const { data, error } = await publicDb.rpc('search_societies', { q: term });
      if (n !== seq.current) return;
      setBusy(false);
      if (error) { setErr('Could not reach Tierbridge. Check your internet connection.'); setHits(null); return; }
      setErr(''); setHits((data || []) as Hit[]);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const pick = async (h: Hit) => {
    await chooseSociety({ slug: h.slug, name: h.name, city: h.city, flats: h.flats });
    router.push('/sign-in');
  };

  return (
    <Screen back title="Find your society">
      <Text style={[T.body, { color: C.ink2, marginBottom: 14 }]}>Search by your apartment’s name or city.</Text>
      <View style={st.search}>
        <Icon name="search" size={20} color={C.ink3} />
        <TextInput value={q} onChangeText={setQ} placeholder="e.g. Swarna Sai Nivas" placeholderTextColor={C.ink3} autoFocus autoCorrect={false}
          style={st.input} returnKeyType="search" accessibilityLabel="Society name or city" />
        {busy && <ActivityIndicator color={C.brand} />}
      </View>
      {err ? <Text style={[T.small, { color: C.bad, marginTop: 10 }]}>{err}</Text> : null}
      {hits && (hits.length ? (
        <Card style={{ marginTop: 16, paddingVertical: 4 }}>
          {hits.map((h, i) => <Row key={h.slug} icon="home" title={h.name} detail={`${h.city} · ${h.flats} flats`} onPress={() => pick(h)} last={i === hits.length - 1} />)}
        </Card>
      ) : (
        <Empty icon="search" title="No society found">Check the spelling, or ask your society’s admin for the exact name.</Empty>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, minHeight: 52 },
  input: { flex: 1, fontFamily: F.medium, fontSize: 16, color: C.ink, paddingVertical: 12 },
});
