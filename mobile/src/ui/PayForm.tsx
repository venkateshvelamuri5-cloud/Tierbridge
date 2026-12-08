import { useState } from 'react';
import { Text, View } from 'react-native';
import { inr, monthLabel, todayISO } from '../lib/format';
import { PickedFile, useSociety } from '../lib/society';
import { db, must } from '../lib/supabase';
import { Button, Chips, DateField, Field, FormError, PhotoField, Segmented, useRun, useToast } from './kit';
import { C, T } from './theme';

/** Mark a month as paid (residents) or record a verified payment (admins). */
export function PayForm({ unitId, months, selected, asAdmin, existing, onDone }: {
  unitId: string; months: string[]; selected: string; asAdmin: boolean; existing?: any; onDone?: () => void;
}) {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const ex = existing || {};
  const [month, setMonth] = useState(selected);
  const [method, setMethod] = useState<'upi' | 'cash' | 'bank'>(ex.method || 'upi');
  const [utr, setUtr] = useState(ex.utr || '');
  const [cashTo, setCashTo] = useState(ex.method === 'cash' ? ex.note || '' : '');
  const [paidOn, setPaidOn] = useState(ex.paid_on || todayISO());
  const [amount, setAmount] = useState(String(ex.amount || s.rateFor(unitId, selected) || ''));
  const [shot, setShot] = useState<PickedFile | null>(null);
  const [err, setErr] = useState('');
  const rate = s.rateFor(unitId, month);

  const submit = async () => {
    setErr('');
    if (method !== 'cash' && utr.trim().length < 6) { setErr('Enter the UTR or reference number so the admins can match your payment.'); return; }
    if (!rate) { setErr('The maintenance amount for this month isn’t set yet. Ask an admin.'); return; }
    await run(async () => {
      const path = await s.upload(shot, 'screenshots');
      const row: any = { society_id: s.society.id, unit_id: unitId, month, method, utr: method === 'cash' ? null : utr.trim(), paid_on: paidOn, note: method === 'cash' ? cashTo.trim() || null : null };
      if (path) row.screenshot_path = path;
      if (asAdmin) { row.amount = Number(amount) || rate; row.status = 'verified'; } else row.status = 'marked';
      const prev = s.payFor(unitId, month);
      if (prev) must(await db.from('payments').update(row).eq('id', prev.id));
      else must(await db.from('payments').insert(row));
      toast(asAdmin ? 'Payment saved' : `${monthLabel(month)} marked as paid`);
      await s.refresh('payments'); onDone?.();
    });
  };

  return (
    <View>
      {months.length > 1 && (
        <View style={{ marginBottom: 14 }}>
          <Text style={[T.label, { marginBottom: 8 }]}>Month</Text>
          <Chips value={month} onChange={setMonth} options={months.map((m) => [m, monthLabel(m)] as [string, string])} />
          <Text style={[T.small, { marginTop: 6 }]}>{rate ? `${inr(rate)} for ${monthLabel(month, true)}` : 'Amount not set for this month'}</Text>
        </View>
      )}
      <Text style={[T.label, { marginBottom: 8 }]}>Paid by</Text>
      <Segmented value={method} onChange={setMethod} options={[['upi', 'UPI'], ['cash', 'Cash'], ['bank', 'Bank']]} />
      {method !== 'cash' ? (
        <Field label="UTR / reference number" value={utr} onChangeText={setUtr} keyboardType="number-pad" autoCorrect={false}
          placeholder="12-digit UTR from your UPI app" hint="In your UPI app’s transaction details (UTR, UPI Ref No. or Transaction ID)." />
      ) : (
        <Field label="Who did you hand the cash to?" value={cashTo} onChangeText={setCashTo} placeholder="e.g. 303 owner" />
      )}
      <DateField label="Paid on" value={paidOn} onChange={setPaidOn} max={todayISO()} />
      {asAdmin && <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />}
      <PhotoField label="Payment screenshot" optional value={shot} onChange={setShot} hint="Helps the admins find your payment faster." />
      <FormError>{err}</FormError>
      <Button title={asAdmin ? 'Save payment' : 'Mark as paid'} icon="check" onPress={submit} busy={busy} />
      {!asAdmin && <Text style={[T.small, { color: C.ink3, textAlign: 'center', marginTop: 10 }]}>An admin will check it against the society account.</Text>}
    </View>
  );
}
