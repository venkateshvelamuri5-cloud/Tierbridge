import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dateLabel, daysUntil, inr, monthLabel, ordinal, thisMonth } from '../../../lib/format';
import { counts, sum, useSociety } from '../../../lib/society';
import { db } from '../../../lib/supabase';
import { Building } from '../../../ui/Building';
import { Icon } from '../../../ui/Icon';
import { Button, Card, MonthChips, Note, Row, Screen, Section } from '../../../ui/kit';
import { C, F, R, T } from '../../../ui/theme';

export default function Home() {
  const s = useSociety();
  const [month, setMonth] = useState(thisMonth());
  const [notices, setNotices] = useState<any[] | null>(null);
  const me = s.me;
  const unit = me ? s.unitById(me.unit_id) : undefined;

  const loadNotices = useCallback(async () => {
    const { data } = await db.from('notices').select('id,title,pinned,created_at,expires_on').eq('society_id', s.society.id)
      .order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(5);
    const today = new Date().toISOString().slice(0, 10);
    setNotices((data || []).filter((n) => !n.expires_on || n.expires_on >= today).slice(0, 3));
  }, [s.society.id]);
  useEffect(() => { loadNotices(); }, [loadNotices]);
  const refresh = async () => { await Promise.all([s.refresh(), loadNotices()]); };

  // The flat's own status for this month.
  const now = thisMonth();
  const myPay = me ? s.payFor(me.unit_id, now) : null;
  const myStatus = myPay ? myPay.status : 'unpaid';
  const myRate = me ? s.rateFor(me.unit_id, now) : null;
  const owed = me ? s.trackedMonths().filter((m) => !counts(s.payFor(me.unit_id, m)) && s.rateFor(me.unit_id, m)) : [];

  const paid = s.units.filter((u) => counts(s.payFor(u.id, month))).length;
  const verified = s.units.filter((u) => s.statusOf(u.id, month) === 'verified').length;
  const bal = s.balanceThrough(now);
  const pendingPay = s.payments.filter((p) => p.status === 'marked').length;
  const pendingExp = s.expenses.filter((e) => e.status === 'pending').length;
  const months = s.trackedMonths();
  const firstName = (me?.full_name || '').trim().split(' ')[0];

  return (
    <Screen onRefresh={refresh}>
      <View style={st.top}>
        <View style={{ flex: 1 }}>
          <Text style={T.small} numberOfLines={1}>{s.society.name}</Text>
          <Text style={T.title}>{firstName ? `Hello, ${firstName}` : unit ? `Flat ${unit.number}` : 'Welcome'}</Text>
        </View>
        <Pressable onPress={() => router.push('/account')} style={st.avatar} accessibilityLabel="My account">
          <Text style={st.avatarText}>{unit?.number || <Icon name="user" color={C.brand} />}</Text>
        </Pressable>
      </View>

      {!s.writable && <Note tone="bad">{s.society.status === 'trial' ? `The free trial ended on ${dateLabel(s.society.trial_ends_on)}` : 'The subscription has ended'}. You can still see everything, but nothing can be changed until an admin renews.</Note>}
      {s.writable && s.society.status === 'trial' && s.isAdmin && daysUntil(s.society.trial_ends_on) <= 7 && (
        <Note tone="warn">Free trial ends in {daysUntil(s.society.trial_ends_on)} days. Renew from Settings on tierbridge.in.</Note>
      )}

      {me && unit && (
        <View style={st.hero}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={st.heroLabel}>Flat {unit.number} · {monthLabel(now, true)}</Text>
            <View style={[st.pill, myStatus === 'verified' && { backgroundColor: C.lit }]}>
              <Text style={[st.pillText, myStatus === 'verified' && { color: C.litInk }]}>
                {{ verified: 'Paid', marked: 'Awaiting check', rejected: 'Not received', unpaid: 'Due' }[myStatus as 'verified']}
              </Text>
            </View>
          </View>
          {myStatus === 'verified' ? (
            <>
              <Text style={st.heroAmount}>All done</Text>
              <Text style={st.heroSub}>{inr(myPay.amount)} received and verified by an admin.</Text>
            </>
          ) : myStatus === 'marked' ? (
            <>
              <Text style={st.heroAmount}>{inr(myPay.amount)}</Text>
              <Text style={st.heroSub}>You marked this as paid. An admin will verify it soon.</Text>
            </>
          ) : myRate ? (
            <>
              <Text style={st.heroAmount}>{inr(myRate)}</Text>
              <Text style={st.heroSub}>{myStatus === 'rejected' ? `Not received: ${myPay.review_note || 'please check and mark again.'}` : `Due by the ${ordinal(s.society.due_day)}.`}{owed.length > 1 ? ` ${owed.length} months due in all.` : ''}</Text>
              {s.writable && <Button title={`Pay ${inr(myRate)}`} variant="inverse" icon="pay" onPress={() => router.push('/pay')} style={{ marginTop: 16 }} />}
            </>
          ) : (
            <>
              <Text style={st.heroAmount}>Not set yet</Text>
              <Text style={st.heroSub}>{s.isAdmin ? 'Set the monthly maintenance and UPI ID in Settings on tierbridge.in so residents can pay.' : 'The admins haven’t set the maintenance amount yet.'}</Text>
            </>
          )}
        </View>
      )}

      {s.isAdmin && (pendingPay > 0 || pendingExp > 0) && (
        <Card style={{ marginTop: 14, paddingVertical: 4 }}>
          {pendingPay > 0 && <Row icon="check" title={`${pendingPay} payment${pendingPay > 1 ? 's' : ''} to verify`} detail="Check them against the society account" onPress={() => router.push('/payments')} last={!pendingExp} tone={C.warnSoft} />}
          {pendingExp > 0 && <Row icon="receipt" title={`${pendingExp} expense${pendingExp > 1 ? 's' : ''} to approve`} detail="Submitted by residents" onPress={() => router.push('/expenses')} last tone={C.warnSoft} />}
        </Card>
      )}

      <Section title="The building" action={<Text style={T.smallStrong}>{paid} of {s.units.length} paid</Text>}>
        <MonthChips value={month} months={months.length ? months : [now]} onChange={setMonth} />
        <Text style={[T.small, { marginVertical: 10 }]}>{verified} verified by an admin for {monthLabel(month, true)}. Your flat has a white outline.</Text>
        <Building month={month} onFlat={() => router.push('/payments')} />
      </Section>

      <Section title="Society fund">
        <Card>
          <Text style={T.small}>Balance today</Text>
          <Text style={[T.hero, T.num, { marginTop: 2 }]}>{inr(bal)}</Text>
          <View style={st.split}>
            <View style={{ flex: 1 }}><Text style={T.small}>Collected in {monthLabel(month)}</Text><Text style={[T.h3, T.num]}>{inr(sum(s.collectedIn(month)))}</Text></View>
            <View style={st.divider} />
            <View style={{ flex: 1 }}><Text style={T.small}>Spent in {monthLabel(month)}</Text><Text style={[T.h3, T.num]}>{inr(sum(s.expensesIn(month)))}</Text></View>
          </View>
          <Button title="See the monthly statement" variant="secondary" small icon="statement" onPress={() => router.push('/statement')} style={{ marginTop: 14 }} />
        </Card>
      </Section>

      <Section title="Notices" action={<Pressable onPress={() => router.push('/notices')} hitSlop={8}><Text style={[T.smallStrong, { color: C.brand }]}>See all</Text></Pressable>}>
        <Card style={{ paddingVertical: 4 }}>
          {notices === null ? <Text style={[T.small, { paddingVertical: 14 }]}>Loading…</Text> : notices.length ? notices.map((n, i) => (
            <Row key={n.id} icon={n.pinned ? 'pin' : 'bell'} title={n.title} detail={dateLabel(n.created_at)} onPress={() => router.push('/notices')} last={i === notices.length - 1} />
          )) : <Text style={[T.small, { paddingVertical: 14 }]}>No notices right now.</Text>}
        </Card>
      </Section>
      <Text style={[T.small, { textAlign: 'center', color: C.ink3, marginTop: 24 }]}>Pull down to refresh</Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 8, paddingBottom: 16 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: F.bold, fontSize: 14, color: C.brand },
  hero: { backgroundColor: C.brand, borderRadius: R.lg, padding: 20, marginTop: 4 },
  heroLabel: { fontFamily: F.semibold, fontSize: 13, color: 'rgba(255,255,255,0.82)' },
  pill: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontFamily: F.bold, fontSize: 12, color: '#FFFFFF' },
  heroAmount: { fontFamily: F.heavy, fontSize: 36, lineHeight: 42, color: '#FFFFFF', marginTop: 12, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  heroSub: { fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.88)', marginTop: 4 },
  split: { flexDirection: 'row', alignItems: 'stretch', marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, gap: 14 },
  divider: { width: StyleSheet.hairlineWidth, backgroundColor: C.line },
});
