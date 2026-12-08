import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dateLabel, inr, methodText, monthLabel, thisMonth } from '../../../lib/format';
import { counts, sum, useSociety } from '../../../lib/society';
import { db, must } from '../../../lib/supabase';
import { Badge, Button, Card, Empty, Field, FileButton, FormError, MonthChips, Screen, Segmented, Sheet, useRun, useToast } from '../../../ui/kit';
import { PayForm } from '../../../ui/PayForm';
import { C, F, T } from '../../../ui/theme';

type Filter = 'all' | 'check' | 'unpaid';

export default function Payments() {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const [month, setMonth] = useState(thisMonth());
  const [filter, setFilter] = useState<Filter>(s.isAdmin && s.payments.some((p) => p.status === 'marked' && p.month === thisMonth()) ? 'check' : 'all');
  const [reject, setReject] = useState<any>(null);
  const [why, setWhy] = useState('');
  const [whyErr, setWhyErr] = useState('');
  const [edit, setEdit] = useState<string | null>(null);
  const adm = s.isAdmin && s.writable;
  const months = s.trackedMonths();
  const otherWaiting = s.payments.filter((p) => p.status === 'marked' && p.month !== month).sort((a, b) => a.month.localeCompare(b.month));

  const nameOf = (unitId: string) => {
    const u = s.unitById(unitId);
    return s.residents.find((x) => x.unit_id === unitId && x.role === (u?.has_tenant ? 'tenant' : 'owner'))?.full_name || '';
  };
  const verify = (id: string) => run(async () => { must(await db.from('payments').update({ status: 'verified', review_note: null }).eq('id', id)); toast('Payment verified'); await s.refresh('payments'); });
  const doReject = async () => {
    if (!why.trim()) { setWhyErr('Add a short reason so the flat knows what to fix.'); return; }
    await run(async () => { must(await db.from('payments').update({ status: 'rejected', review_note: why.trim() }).eq('id', reject.id)); setReject(null); toast('Marked as not received'); await s.refresh('payments'); });
  };

  const units = s.units.filter((u) => {
    const st = s.statusOf(u.id, month);
    return filter === 'all' || (filter === 'check' ? st === 'marked' : st === 'unpaid' || st === 'rejected');
  });
  const paid = s.units.filter((u) => counts(s.payFor(u.id, month))).length;

  return (
    <Screen title="Payments" subtitle={`${paid} of ${s.units.length} flats paid · ${inr(sum(s.collectedIn(month)))} collected`} onRefresh={() => s.refresh('payments', 'residents')}>
      <MonthChips value={month} months={months.length ? months : [thisMonth()]} onChange={setMonth} />
      <View style={{ height: 12 }} />
      <Segmented value={filter} onChange={setFilter} options={[['all', 'All flats'], ['check', s.isAdmin ? 'To verify' : 'Awaiting check'], ['unpaid', 'Not paid']]} />
      {s.isAdmin && otherWaiting.length > 0 && (
        <Text style={[T.small, { marginBottom: 12 }]}>Also awaiting your check: {otherWaiting.map((p) => `${s.unitById(p.unit_id)?.number} (${monthLabel(p.month)})`).join(', ')}</Text>
      )}
      {units.length ? units.map((u) => {
        const p = s.payFor(u.id, month); const st = p ? p.status : 'unpaid'; const name = nameOf(u.id);
        const rate = s.rateFor(u.id, month);
        return (
          <Card key={u.id} style={{ marginBottom: 10 }}>
            <View style={styles.head}>
              <View style={[styles.flat, u.id === s.me?.unit_id && { backgroundColor: C.brand }]}><Text style={[styles.flatText, u.id === s.me?.unit_id && { color: '#FFFFFF' }]}>{u.number}</Text></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Badge status={st} />
                {name ? <Text style={T.small} numberOfLines={1}>{name}</Text> : null}
              </View>
              <Text style={[T.h3, T.num, !p && { color: C.ink3 }]}>{p ? inr(p.amount) : rate ? inr(rate) : ''}</Text>
            </View>
            {p && (
              <Text style={[T.small, { marginTop: 10 }]}>{methodText(p)} · paid {dateLabel(p.paid_on)} · marked by {s.who(p.marked_by)}{p.reviewed_by ? ` · ${p.status === 'verified' ? 'verified' : 'checked'} by ${s.who(p.reviewed_by)}` : ''}</Text>
            )}
            {p?.review_note ? <Text style={[T.small, { color: C.bad, marginTop: 2 }]}>{p.review_note}</Text> : null}
            {(p?.screenshot_path || adm) && (
              <View style={styles.actions}>
                {p && <FileButton path={p.screenshot_path} label="Screenshot" getUrl={s.fileUrl} />}
                {adm && (p ? (
                  <>
                    {p.status !== 'verified' && <Button title="Verify" icon="check" variant="good" small busy={busy} onPress={() => verify(p.id)} />}
                    {p.status !== 'rejected' && <Button title="Not received" variant="danger" small onPress={() => { setWhy(''); setWhyErr(''); setReject(p); }} />}
                    <Button title="Edit" variant="secondary" small onPress={() => setEdit(u.id)} />
                  </>
                ) : <Button title="Record payment" icon="plus" variant="secondary" small onPress={() => setEdit(u.id)} />)}
              </View>
            )}
          </Card>
        );
      }) : <Empty icon="check" title={filter === 'check' ? 'Nothing to verify' : 'Every flat has paid'}>{filter === 'check' ? `No payments are waiting for a check in ${monthLabel(month, true)}.` : `For ${monthLabel(month, true)}.`}</Empty>}

      <Sheet open={!!reject} onClose={() => setReject(null)} title={reject ? `Flat ${s.unitById(reject.unit_id)?.number}: not received?` : ''}>
        <Text style={[T.body, { color: C.ink2, marginBottom: 14 }]}>The flat will see “Not received” with your reason, and can mark it again with the right details.</Text>
        <Field label="Reason" value={why} onChangeText={setWhy} placeholder="e.g. No credit with this UTR in the society account" />
        <FormError>{whyErr}</FormError>
        <Button title="Mark as not received" variant="danger" busy={busy} onPress={doReject} />
      </Sheet>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit ? `${s.payFor(edit, month) ? 'Edit' : 'Record'} payment · flat ${s.unitById(edit)?.number}` : ''}>
        <Text style={[T.small, { marginBottom: 14 }]}>Saved as verified. Use this for cash handed to you, or to correct a resident’s entry.</Text>
        {edit && <PayForm unitId={edit} months={[month]} selected={month} asAdmin existing={s.payFor(edit, month)} onDone={() => setEdit(null)} />}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flat: { minWidth: 50, height: 42, paddingHorizontal: 6, borderRadius: 12, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' },
  flatText: { fontFamily: F.heavy, fontSize: 15, color: C.brand },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
