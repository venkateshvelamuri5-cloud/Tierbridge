import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { addMonths, dateLabel, inr, methodText, monthLabel, thisMonth, upiLink } from '../../../lib/format';
import { counts, useSociety } from '../../../lib/society';
import { Badge, Button, Card, Empty, FileButton, Note, Screen, Section, Sheet, useToast } from '../../../ui/kit';
import { PayForm } from '../../../ui/PayForm';
import { C, F, R, T } from '../../../ui/theme';

export default function Pay() {
  const s = useSociety();
  if (!s.me) return <Screen title="Pay"><Empty title="No flat linked">This login isn’t linked to a flat.</Empty></Screen>;
  return <PayInner />;
}

function PayInner() {
  const s = useSociety();
  const toast = useToast();
  const [fix, setFix] = useState<string | null>(null);
  const unitId = s.me!.unit_id;
  const unit = s.unitById(unitId)!;
  const months = s.trackedMonths().concat([addMonths(thisMonth(), 1)]);
  const open = months.filter((m) => !counts(s.payFor(unitId, m)));
  const target = open.find((m) => m <= thisMonth()) || open[0] || thisMonth();
  const amount = s.rateFor(unitId, target);
  const note = `Maintenance ${unit.number} ${monthLabel(target)}`;
  const st = s.society;
  const due = open.filter((m) => m <= thisMonth()).length;
  const hist = s.payments.filter((p) => p.unit_id === unitId).sort((a, b) => b.month.localeCompare(a.month));

  const openUpi = async () => {
    if (!st.upi_id) return;
    const link = upiLink(st.upi_id, st.payee_name || st.name, amount, note);
    try {
      if (Platform.OS === 'web') throw new Error('web');
      await Linking.openURL(link);
    } catch {
      Alert.alert('No UPI app found', `Pay ${amount ? inr(amount) : ''} to ${st.upi_id} from any UPI app, then mark it below.`);
    }
  };
  const copy = async () => { await Clipboard.setStringAsync(st.upi_id || ''); toast('UPI ID copied'); };

  return (
    <Screen title="Pay maintenance" subtitle={`Flat ${unit.number} · ${due ? `${due} month${due > 1 ? 's' : ''} due` : 'All paid up'}`} onRefresh={() => s.refresh('payments')}>
      {!s.writable && <Note tone="bad">The society is read-only right now, so payments can’t be marked.</Note>}

      <Text style={st2.step}>Step 1</Text>
      <Card>
        {st.upi_id ? (
          <>
            <Text style={T.small}>Amount for {monthLabel(target, true)}</Text>
            <Text style={[T.hero, T.num]}>{amount ? inr(amount) : '—'}</Text>
            <View style={st2.upi}>
              <View style={{ flex: 1 }}>
                <Text style={T.small}>Society UPI ID</Text>
                <Text style={[T.bodyStrong]} selectable>{st.upi_id}</Text>
                {st.payee_name ? <Text style={T.small}>{st.payee_name}</Text> : null}
              </View>
              <Button title="Copy" icon="copy" variant="secondary" small onPress={copy} />
            </View>
            <Button title="Pay with UPI app" icon="pay" onPress={openUpi} style={{ marginTop: 14 }} />
            <Text style={[T.small, { marginTop: 10 }]}>Opens GPay, PhonePe, Paytm or any UPI app with the amount and note filled in.</Text>
          </>
        ) : (
          <Text style={T.body}>The admins haven’t added the society’s UPI ID yet. You can still pay by cash and mark it below.</Text>
        )}
      </Card>

      <Text style={st2.step}>Step 2</Text>
      <Card>
        <Text style={[T.h3, { marginBottom: 12 }]}>Mark it as paid</Text>
        {!s.writable ? <Text style={T.small}>Not available while the society is read-only.</Text>
          : open.length ? <PayForm key={target} unitId={unitId} months={open} selected={target} asAdmin={false} />
            : <Text style={T.body}>Every month so far is marked as paid. Thank you!</Text>}
      </Card>

      <Section title="Payment history">
        {hist.length ? hist.map((p) => (
          <Card key={p.id} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={T.bodyStrong}>{monthLabel(p.month, true)}</Text>
                <Badge status={p.status} />
              </View>
              <Text style={[T.h3, T.num]}>{inr(p.amount)}</Text>
            </View>
            <Text style={[T.small, { marginTop: 8 }]}>{methodText(p)} · paid {dateLabel(p.paid_on)}</Text>
            {p.review_note ? <Text style={[T.small, { color: C.bad, marginTop: 2 }]}>{p.review_note}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <FileButton path={p.screenshot_path} label="Screenshot" getUrl={s.fileUrl} />
              {p.status !== 'verified' && s.writable && <Button title={p.status === 'rejected' ? 'Mark again' : 'Edit'} variant="secondary" small onPress={() => setFix(p.month)} />}
            </View>
          </Card>
        )) : <Empty icon="list" title="No payments yet">Payments you mark will show here.</Empty>}
      </Section>

      <Sheet open={!!fix} onClose={() => setFix(null)} title={fix ? `Payment for ${monthLabel(fix, true)}` : ''}>
        {fix && <PayForm unitId={unitId} months={[fix]} selected={fix} asAdmin={false} existing={s.payFor(unitId, fix)} onDone={() => setFix(null)} />}
      </Sheet>
    </Screen>
  );
}

const st2 = StyleSheet.create({
  step: { fontFamily: F.bold, fontSize: 12, color: C.brand, marginTop: 18, marginBottom: 8, letterSpacing: 0.3 },
  upi: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 12, borderRadius: R.md, backgroundColor: C.bg },
});
