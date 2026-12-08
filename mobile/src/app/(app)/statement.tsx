import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { WEB_URL } from '../../lib/config';
import { addMonths, dateLabel, inr, monthLabel, thisMonth, waLink } from '../../lib/format';
import { counts, sum, useSociety } from '../../lib/society';
import { Badge, Button, Card, FileButton, MonthChips, Screen, Section } from '../../ui/kit';
import { C, T } from '../../ui/theme';

export default function Statement() {
  const s = useSociety();
  const [m, setM] = useState(thisMonth());
  const opening = s.balanceThrough(addMonths(m, -1));
  const coll = s.collectedIn(m);
  const exps = s.expensesIn(m).slice().sort((a, b) => a.spent_on.localeCompare(b.spent_on));
  const inT = sum(coll), outT = sum(exps), closing = opening + inT - outT;
  const unpaid = s.units.filter((u) => !counts(s.payFor(u.id, m)));
  const summary = `${s.society.name}: statement for ${monthLabel(m, true)}\nOpening balance: ${inr(opening)}\nCollected: ${inr(inT)} from ${coll.length} of ${s.units.length} flats\nSpent: ${inr(outT)}\n${exps.map((e) => `  • ${e.title}: ${inr(e.amount)}`).join('\n')}\nClosing balance: ${inr(closing)}\n${unpaid.length ? `Not yet paid: ${unpaid.map((u) => u.number).join(', ')}\n` : ''}Bills and details: ${WEB_URL}/${s.society.slug}`;

  const Line = ({ label, value, strong }: { label: string; value: number; strong?: boolean }) => (
    <View style={st.line}><Text style={strong ? T.bodyStrong : T.body}>{label}</Text><Text style={[strong ? T.h3 : T.body, T.num]}>{inr(value)}</Text></View>
  );

  return (
    <Screen back title="Monthly statement" onRefresh={() => s.refresh('payments', 'expenses')}>
      <MonthChips value={m} months={s.trackedMonths().length ? s.trackedMonths() : [thisMonth()]} onChange={setM} />
      <Card style={{ marginTop: 14 }}>
        <Line label="Opening balance" value={opening} />
        <Line label={`Collected (${coll.length} of ${s.units.length} flats)`} value={inT} />
        <Line label="Spent" value={-outT} />
        <View style={[st.line, { borderBottomWidth: 0, paddingTop: 12 }]}><Text style={T.h3}>Closing balance</Text><Text style={[T.title, T.num]}>{inr(closing)}</Text></View>
        <Button title="Share on WhatsApp" icon="whatsapp" variant="secondary" small onPress={() => Linking.openURL(waLink('', summary))} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      </Card>

      <Section title="Expenses">
        <Card style={{ paddingVertical: 4 }}>
          {exps.length ? exps.map((e, i) => (
            <View key={e.id} style={[st.item, i === exps.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={T.bodyStrong}>{e.title}</Text>
                <Text style={T.small}>{dateLabel(e.spent_on)} · {e.category}</Text>
                {e.bill_path ? <View style={{ flexDirection: 'row', marginTop: 6 }}><FileButton path={e.bill_path} label="Bill" getUrl={s.fileUrl} /></View> : null}
              </View>
              <Text style={[T.bodyStrong, T.num]}>{inr(e.amount)}</Text>
            </View>
          )) : <Text style={[T.small, { paddingVertical: 14 }]}>No expenses this month.</Text>}
        </Card>
      </Section>

      <Section title="Collections">
        <Card style={{ paddingVertical: 4 }}>
          {s.units.map((u, i) => {
            const p = s.payFor(u.id, m);
            return (
              <View key={u.id} style={[st.item, i === s.units.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={[T.bodyStrong, { width: 64 }]}>{u.number}</Text>
                <View style={{ flex: 1 }}><Badge status={p ? p.status : 'unpaid'} />{p ? <Text style={[T.small, { marginTop: 2 }]}>{dateLabel(p.paid_on)}</Text> : null}</View>
                <Text style={[T.body, T.num, !(p && counts(p)) && { color: C.ink3 }]}>{p && counts(p) ? inr(p.amount) : '—'}</Text>
              </View>
            );
          })}
        </Card>
      </Section>
    </Screen>
  );
}

const st = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
});
