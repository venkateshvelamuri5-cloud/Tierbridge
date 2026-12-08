import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES, dateLabel, inr, monthLabel, monthOf, thisMonth, todayISO } from '../../../lib/format';
import { PickedFile, sum, useSociety } from '../../../lib/society';
import { db, must } from '../../../lib/supabase';
import { Icon } from '../../../ui/Icon';
import { Badge, Button, Card, Chips, DateField, Empty, Field, FileButton, FormError, MonthChips, PhotoField, Screen, Section, Sheet, useRun, useToast } from '../../../ui/kit';
import { C, R, T } from '../../../ui/theme';

export default function Expenses() {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const [month, setMonth] = useState(thisMonth());
  const [form, setForm] = useState<{ open: boolean; ex?: any }>({ open: false });
  const [rej, setRej] = useState<any>(null);
  const [why, setWhy] = useState('');
  const [showRejected, setShowRejected] = useState(false);
  const adm = s.isAdmin;
  const approved = s.expensesIn(month);
  const pending = s.expenses.filter((e) => e.status === 'pending');
  const rejected = s.expensesIn(month, 'rejected');

  const approve = (id: string) => run(async () => { must(await db.from('expenses').update({ status: 'approved', review_note: null }).eq('id', id)); toast('Expense approved'); await s.refresh('expenses'); });
  const doReject = async () => {
    if (!why.trim()) { toast('Add a reason.', true); return; }
    await run(async () => { must(await db.from('expenses').update({ status: 'rejected', review_note: why.trim() }).eq('id', rej.id)); setRej(null); toast(rej.status === 'pending' ? 'Expense rejected' : 'Expense cancelled'); await s.refresh('expenses'); });
  };

  const Item = ({ e, actions }: { e: any; actions?: boolean }) => (
    <Card style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={st.icon}><Icon name="receipt" size={20} color={C.brand} /></View>
        <View style={{ flex: 1 }}>
          <Text style={T.bodyStrong}>{e.title}</Text>
          <Text style={T.small}>{e.category} · {dateLabel(e.spent_on)}{e.paid_by ? ` · ${e.paid_by}` : ''}</Text>
        </View>
        <Text style={[T.h3, T.num]}>{inr(e.amount)}</Text>
      </View>
      {e.status !== 'approved' && <View style={{ marginTop: 10 }}><Badge status={e.status} /></View>}
      <Text style={[T.small, { marginTop: 8, color: C.ink3 }]}>Added by {s.who(e.submitted_by)}{e.reviewed_by && e.reviewed_by !== e.submitted_by ? ` · ${e.status === 'approved' ? 'approved' : 'reviewed'} by ${s.who(e.reviewed_by)}` : ''}</Text>
      {e.notes ? <Text style={[T.small, { marginTop: 4 }]}>{e.notes}</Text> : null}
      {e.review_note ? <Text style={[T.small, { color: C.bad, marginTop: 4 }]}>{e.review_note}</Text> : null}
      <View style={st.actions}>
        {e.bill_path ? <FileButton path={e.bill_path} label="View bill" getUrl={s.fileUrl} /> : <Text style={[T.small, { color: C.ink3 }]}>No bill attached</Text>}
        {actions && adm && s.writable && (e.status === 'pending' ? (
          <>
            <Button title="Approve" icon="check" variant="good" small busy={busy} onPress={() => approve(e.id)} />
            <Button title="Reject" variant="danger" small onPress={() => { setWhy(''); setRej(e); }} />
          </>
        ) : (
          <>
            <Button title="Edit" variant="secondary" small onPress={() => setForm({ open: true, ex: e })} />
            <Button title="Cancel" variant="danger" small onPress={() => { setWhy(''); setRej(e); }} />
          </>
        ))}
      </View>
    </Card>
  );

  return (
    <Screen title="Expenses" subtitle="Every rupee spent from the society fund, with its bill." onRefresh={() => s.refresh('expenses')}
      right={s.writable ? <Pressable onPress={() => setForm({ open: true })} style={st.add} accessibilityLabel={adm ? 'Add expense' : 'Submit an expense'}><Icon name="plus" size={22} color="#FFFFFF" /></Pressable> : undefined}>
      {pending.length > 0 && (
        <Section title="Waiting for approval" style={{ marginTop: 0, marginBottom: 8 }}>
          <Text style={[T.small, { marginBottom: 10 }]}>Submitted by residents. These don’t count until an admin approves them.</Text>
          {pending.map((e) => <Item key={e.id} e={e} actions />)}
        </Section>
      )}
      <MonthChips value={month} months={s.trackedMonths().length ? s.trackedMonths() : [thisMonth()]} onChange={setMonth} />
      <Card style={st.total}>
        <Text style={T.small}>Spent in {monthLabel(month, true)}</Text>
        <Text style={[T.title, T.num]}>{inr(sum(approved))}</Text>
      </Card>
      {approved.length ? approved.map((e) => <Item key={e.id} e={e} actions />) : <Empty icon="receipt" title="No expenses this month">{adm ? 'Tap + to add one with its bill.' : 'Expenses the admins add will show here.'}</Empty>}
      {rejected.length > 0 && (
        <>
          <Button title={`${showRejected ? 'Hide' : 'Show'} rejected or cancelled (${rejected.length})`} variant="ghost" small onPress={() => setShowRejected(!showRejected)} />
          {showRejected && rejected.map((e) => <Item key={e.id} e={e} />)}
        </>
      )}

      <Sheet open={form.open} onClose={() => setForm({ open: false })} title={form.ex ? 'Edit expense' : adm ? 'Add expense' : 'Submit an expense'}>
        {form.open && <ExpenseForm ex={form.ex} onDone={(m) => { setForm({ open: false }); if (m) setMonth(m); }} />}
      </Sheet>
      <Sheet open={!!rej} onClose={() => setRej(null)} title={rej ? `${rej.status === 'pending' ? 'Reject' : 'Cancel'} “${rej.title}”?` : ''}>
        <Text style={[T.body, { color: C.ink2, marginBottom: 14 }]}>It stays visible in the rejected list and the activity log, but no longer counts against the fund.</Text>
        <Field label="Reason" value={why} onChangeText={setWhy} />
        <Button title={rej?.status === 'pending' ? 'Reject expense' : 'Cancel expense'} variant="danger" busy={busy} onPress={doReject} />
      </Sheet>
    </Screen>
  );
}

function ExpenseForm({ ex, onDone }: { ex?: any; onDone: (month?: string) => void }) {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const adm = s.isAdmin; const editing = !!ex;
  const [title, setTitle] = useState(ex?.title || '');
  const [category, setCategory] = useState(ex?.category || (adm ? 'Electricity' : 'Repairs'));
  const [amount, setAmount] = useState(ex?.amount ? String(ex.amount) : '');
  const [spentOn, setSpentOn] = useState(ex?.spent_on || todayISO());
  const [paidBy, setPaidBy] = useState(ex?.paid_by || '');
  const [notes, setNotes] = useState(ex?.notes || '');
  const [bill, setBill] = useState<PickedFile | null>(null);
  const [err, setErr] = useState('');
  const billRequired = adm && !editing;

  const save = async () => {
    setErr('');
    if (!title.trim()) { setErr('Say what the expense was for.'); return; }
    if (!(Number(amount) > 0)) { setErr('Enter the amount.'); return; }
    if (billRequired && !bill) { setErr('Add a photo of the bill or receipt. Everyone can see the bill for every expense.'); return; }
    await run(async () => {
      const path = await s.upload(bill, 'bills');
      const row: any = { society_id: s.society.id, title: title.trim(), category, amount: Number(amount), spent_on: spentOn, paid_by: paidBy.trim() || null, notes: notes.trim() || null };
      if (path) row.bill_path = path;
      if (editing) must(await db.from('expenses').update(row).eq('id', ex.id)); else must(await db.from('expenses').insert(row));
      toast(editing ? 'Expense updated' : adm ? 'Expense added' : 'Sent to the admins for approval');
      await s.refresh('expenses'); onDone(monthOf(spentOn));
    });
  };

  return (
    <View>
      {!adm && <Text style={[T.small, { marginBottom: 14 }]}>For things you paid for the building yourself, like a small repair. An admin will check it before it counts.</Text>}
      <Field label="What was it for?" value={title} onChangeText={setTitle} placeholder="e.g. Electricity bill, common area" />
      <Text style={[T.label, { marginBottom: 8 }]}>Category</Text>
      <Chips value={category} onChange={setCategory} options={CATEGORIES.map((c) => [c, c] as [string, string])} />
      <View style={{ height: 14 }} />
      <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
      <DateField label="Date paid" value={spentOn} onChange={setSpentOn} max={todayISO()} />
      <Field label="Paid to / by" optional value={paidBy} onChangeText={setPaidBy} placeholder="e.g. APEPDCL, Ramesh (watchman)" />
      <PhotoField label="Bill or receipt" optional={!billRequired} value={bill} onChange={setBill} hint={editing && ex?.bill_path ? 'Leave empty to keep the current bill.' : undefined} />
      <Field label="Notes" optional value={notes} onChangeText={setNotes} multiline />
      <FormError>{err}</FormError>
      <Button title={editing ? 'Save changes' : adm ? 'Add expense' : 'Submit for approval'} onPress={save} busy={busy} />
    </View>
  );
}

const st = StyleSheet.create({
  add: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' },
  total: { marginTop: 12, marginBottom: 12, borderRadius: R.lg },
});
