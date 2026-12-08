import { useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import { waLink } from '../../lib/format';
import { useSociety } from '../../lib/society';
import { Icon } from '../../ui/Icon';
import { Badge, Button, Card, Empty, Screen } from '../../ui/kit';
import { C, F, R, T } from '../../ui/theme';

export default function Residents() {
  const s = useSociety();
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const units = s.units.filter((u) => {
    if (!term) return true;
    const people = s.residents.filter((r) => r.unit_id === u.id);
    return u.number.toLowerCase().includes(term) || people.some((r) => (r.full_name || '').toLowerCase().includes(term));
  });

  return (
    <Screen back title="Residents" subtitle={`${s.units.length} flats`} onRefresh={() => s.refresh('residents')}>
      <View style={st.search}>
        <Icon name="search" size={20} color={C.ink3} />
        <TextInput value={q} onChangeText={setQ} placeholder="Flat number or name" placeholderTextColor={C.ink3} style={st.input} autoCorrect={false} />
      </View>
      {units.length ? units.map((u) => {
        const people = s.residents.filter((r) => r.unit_id === u.id).sort((a, b) => a.role.localeCompare(b.role));
        return (
          <Card key={u.id} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <Text style={T.h3}>Flat {u.number}</Text>
              {u.has_tenant && <Badge status="open" label="Rented" />}
            </View>
            {people.filter((r) => r.role === 'owner' || u.has_tenant).map((r) => (
              <View key={r.user_id} style={st.person}>
                <View style={{ flex: 1 }}>
                  <Text style={T.bodyStrong}>{r.full_name || <Text style={{ color: C.ink3, fontFamily: F.regular }}>Name not added</Text>}</Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 2 }}>
                    <Text style={T.small}>{r.role === 'owner' ? 'Owner' : 'Tenant'}</Text>
                    {r.is_admin && <Badge status="admin" />}
                    {!r.signed_in && <Text style={[T.small, { color: C.ink3 }]}>· not signed in yet</Text>}
                  </View>
                </View>
                {r.phone ? (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Button title="" icon="phone" variant="secondary" small onPress={() => Linking.openURL(`tel:${r.phone}`)} />
                    <Button title="" icon="whatsapp" variant="secondary" small onPress={() => Linking.openURL(waLink(r.phone!, 'Hi'))} />
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
        );
      }) : <Empty icon="users" title="No match">Try a flat number like 203.</Empty>}
      {s.isAdmin && <Text style={[T.small, { textAlign: 'center', marginTop: 12 }]}>To reset passwords or make someone an admin, use Residents on tierbridge.in.</Text>}
    </Screen>
  );
}

const st = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, minHeight: 50, marginBottom: 14 },
  input: { flex: 1, fontFamily: F.medium, fontSize: 16, color: C.ink, paddingVertical: 10 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
});
