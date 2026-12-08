import { Linking, Text, View } from 'react-native';
import { WEB_URL } from '../../lib/config';
import { inr, monthLabel, ordinal, thisMonth, waLink } from '../../lib/format';
import { counts, useSociety } from '../../lib/society';
import { Badge, Button, Card, Empty, Screen } from '../../ui/kit';
import { C, T } from '../../ui/theme';

export default function Dues() {
  const s = useSociety();
  const months = s.trackedMonths();
  const url = `${WEB_URL}/${s.society.slug}`;
  const due = s.units.map((u) => {
    const list = months.filter((m) => !counts(s.payFor(u.id, m)) && s.rateFor(u.id, m));
    return { unit: u, months: list, amount: list.reduce((a, m) => a + (s.rateFor(u.id, m) || 0), 0) };
  }).filter((d) => d.months.length);
  const total = due.reduce((a, d) => a + d.amount, 0);
  const contact = (unitId: string, hasTenant: boolean) => {
    const pick = s.residents.filter((r) => r.unit_id === unitId);
    return (pick.find((r) => r.role === (hasTenant ? 'tenant' : 'owner')) || pick.find((r) => r.role === 'owner'))?.phone || '';
  };
  const msgFor = (d: typeof due[0]) => `Hi, this is a reminder from ${s.society.name}. Maintenance for flat ${d.unit.number} is pending for ${d.months.map((m) => monthLabel(m)).join(', ')} (total ${inr(d.amount)}). Please pay to UPI ID ${s.society.upi_id || '(ask an admin)'} and mark it as paid in the Tierbridge app or at ${url}`;
  const group = `Maintenance status for ${monthLabel(thisMonth(), true)} (${s.society.name}):\n` +
    (due.length ? `Pending: ${due.map((d) => `${d.unit.number} (${d.months.length === 1 ? monthLabel(d.months[0]) : d.months.length + ' months'})`).join(', ')}` : 'All flats are paid up 🎉') +
    `\nPlease pay by the ${ordinal(s.society.due_day)} and mark it on Tierbridge with your UTR: ${url}`;

  return (
    <Screen back title="Pending dues" subtitle={due.length ? `${due.length} flat${due.length > 1 ? 's' : ''} · ${inr(total)} pending` : 'Everyone is paid up'} onRefresh={() => s.refresh('payments', 'residents')}>
      <Text style={[T.small, { marginBottom: 14 }]}>Months with no payment marked, from {monthLabel(s.society.start_month, true)} to now. Due by the {ordinal(s.society.due_day)} of each month.</Text>
      {s.isAdmin && <Button title="Post reminder in WhatsApp group" icon="whatsapp" onPress={() => Linking.openURL(waLink('', group))} style={{ marginBottom: 16 }} />}
      {due.length ? due.map((d) => (
        <Card key={d.unit.id} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={T.h3}>Flat {d.unit.number}</Text>
            <Text style={[T.h3, T.num]}>{inr(d.amount)}</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {d.months.map((m) => <Badge key={m} status={s.statusOf(d.unit.id, m) === 'rejected' ? 'rejected' : 'unpaid'} label={monthLabel(m)} />)}
          </View>
          {s.isAdmin && <Button title="Remind on WhatsApp" icon="whatsapp" variant="secondary" small onPress={() => Linking.openURL(waLink(contact(d.unit.id, d.unit.has_tenant), msgFor(d)))} style={{ marginTop: 12, alignSelf: 'flex-start' }} />}
        </Card>
      )) : <Empty icon="check" title="Every flat is paid up">Nothing pending. 🎉</Empty>}
      {s.isAdmin && due.length > 0 && <Text style={[T.small, { color: C.ink3, marginTop: 8 }]}>Reminders go to the flat’s saved number (the tenant’s if rented). If none is saved, you choose who to send it to.</Text>}
    </Screen>
  );
}
