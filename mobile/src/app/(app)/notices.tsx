import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';
import { WEB_URL } from '../../lib/config';
import { dateLabel, timeLabel, todayISO, waLink } from '../../lib/format';
import { PickedFile, useSociety } from '../../lib/society';
import { db, must } from '../../lib/supabase';
import { Icon } from '../../ui/Icon';
import { Badge, Button, Card, confirm, Empty, Field, FileButton, FormError, PhotoField, Screen, Sheet, useRun, useToast } from '../../ui/kit';
import { C, T } from '../../ui/theme';

export default function Notices() {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const [items, setItems] = useState<any[] | null>(null);
  const [reads, setReads] = useState<Record<string, number>>({});
  const [form, setForm] = useState<{ open: boolean; n?: any }>({ open: false });
  const [showOld, setShowOld] = useState(false);

  const load = useCallback(async () => {
    const list = must(await db.from('notices').select('*').eq('society_id', s.society.id).order('pinned', { ascending: false }).order('created_at', { ascending: false })) as any[];
    setItems(list);
    if (!list.length) return;
    const r = must(await db.from('notice_reads').select('notice_id,user_id').in('notice_id', list.map((n) => n.id))) as any[];
    const c: Record<string, number> = {}; r.forEach((x) => { c[x.notice_id] = (c[x.notice_id] || 0) + 1; }); setReads(c);
    if (s.me) {
      const mine = new Set(r.filter((x) => x.user_id === s.me!.user_id).map((x) => x.notice_id));
      const unread = list.filter((n) => !mine.has(n.id));
      if (unread.length) await db.from('notice_reads').insert(unread.map((n) => ({ notice_id: n.id, user_id: s.me!.user_id })));
    }
  }, [s.society.id, s.me]);
  useEffect(() => { load().catch(() => setItems([])); }, [load]);

  const today = todayISO();
  const current = (items || []).filter((n) => !n.expires_on || n.expires_on >= today);
  const old = (items || []).filter((n) => n.expires_on && n.expires_on < today);
  const active = s.residents.filter((r) => r.active && r.signed_in).length;
  const remove = async (n: any) => {
    if (!(await confirm('Remove this notice?', `“${n.title}” will be removed. It stays in the activity log.`, 'Remove', true))) return;
    await run(async () => { must(await db.from('notices').delete().eq('id', n.id)); toast('Notice removed'); await load(); });
  };
  const share = (n: any) => Linking.openURL(waLink('', `${s.society.name} notice: ${n.title}\n\n${n.body || ''}\n\n${WEB_URL}/${s.society.slug}/notices`));

  const NoticeCard = ({ n }: { n: any }) => (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <Text style={[T.h3, { flex: 1 }]}>{n.title}</Text>
        {n.pinned && <Badge status="admin" label="Pinned" />}
      </View>
      <Text style={[T.small, { color: C.ink3, marginTop: 2 }]}>{timeLabel(n.created_at)} · {s.who(n.created_by)}{n.expires_on ? ` · until ${dateLabel(n.expires_on)}` : ''}</Text>
      {n.body ? <Text style={[T.body, { marginTop: 10 }]} selectable>{n.body}</Text> : null}
      {s.isAdmin && <Text style={[T.small, { marginTop: 10 }]}>Read by {reads[n.id] || 0} of {active} residents</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <FileButton path={n.attachment_path} label="Attachment" getUrl={s.fileUrl} />
        <Button title="Share" icon="whatsapp" variant="secondary" small onPress={() => share(n)} />
        {s.isAdmin && s.writable && <>
          <Button title="Edit" variant="secondary" small onPress={() => setForm({ open: true, n })} />
          <Button title="Remove" variant="danger" small busy={busy} onPress={() => remove(n)} />
        </>}
      </View>
    </Card>
  );

  return (
    <Screen back title="Notice board" onRefresh={load}
      right={s.isAdmin && s.writable ? <Pressable onPress={() => setForm({ open: true })} accessibilityLabel="Post a notice" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" color="#FFFFFF" /></Pressable> : undefined}>
      {items === null ? <Text style={T.small}>Loading…</Text> : current.length ? current.map((n) => <NoticeCard key={n.id} n={n} />)
        : <Empty icon="bell" title="No notices right now">{s.isAdmin ? 'Tap + to post one for the whole building.' : 'Announcements from the admins will show here.'}</Empty>}
      {old.length > 0 && <>
        <Button title={`${showOld ? 'Hide' : 'Show'} expired notices (${old.length})`} variant="ghost" small onPress={() => setShowOld(!showOld)} />
        {showOld && old.map((n) => <NoticeCard key={n.id} n={n} />)}
      </>}
      <Sheet open={form.open} onClose={() => setForm({ open: false })} title={form.n ? 'Edit notice' : 'Post a notice'}>
        {form.open && <NoticeForm n={form.n} onDone={async () => { setForm({ open: false }); await load(); }} />}
      </Sheet>
    </Screen>
  );
}

function NoticeForm({ n, onDone }: { n?: any; onDone: () => void }) {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const [title, setTitle] = useState(n?.title || '');
  const [body, setBody] = useState(n?.body || '');
  const [pinned, setPinned] = useState(!!n?.pinned);
  const [until, setUntil] = useState(n?.expires_on || '');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [err, setErr] = useState('');
  const save = async () => {
    setErr('');
    if (!title.trim()) { setErr('Give the notice a title.'); return; }
    if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) { setErr('Write the date as YYYY-MM-DD, or leave it empty.'); return; }
    await run(async () => {
      const path = await s.upload(file, 'notices');
      const row: any = { society_id: s.society.id, title: title.trim(), body: body.trim(), pinned, expires_on: until || null };
      if (path) row.attachment_path = path;
      if (n) must(await db.from('notices').update(row).eq('id', n.id)); else must(await db.from('notices').insert(row));
      toast(n ? 'Notice updated' : 'Notice posted'); onDone();
    });
  };
  return (
    <View>
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Water supply off on Tuesday, 10 am to 2 pm" />
      <Field label="Details" optional value={body} onChangeText={setBody} multiline />
      <PhotoField label="Photo" optional value={file} onChange={setFile} />
      <Field label="Show until" optional value={until} onChangeText={setUntil} placeholder="YYYY-MM-DD" hint="After this date it moves to expired notices." />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <Text style={T.label}>Pin to the top</Text>
        <Switch value={pinned} onValueChange={setPinned} trackColor={{ true: C.brand, false: C.line }} thumbColor="#FFFFFF" />
      </View>
      <FormError>{err}</FormError>
      <Button title={n ? 'Save changes' : 'Post notice'} onPress={save} busy={busy} />
    </View>
  );
}
