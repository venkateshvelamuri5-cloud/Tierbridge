import { useCallback, useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { TICKET_CATEGORIES, timeLabel } from '../../lib/format';
import { PickedFile, useSociety } from '../../lib/society';
import { db, must } from '../../lib/supabase';
import { Icon } from '../../ui/Icon';
import { Badge, Button, Card, Chips, Empty, Field, FileButton, FormError, PhotoField, Screen, Segmented, Sheet, useRun, useToast } from '../../ui/kit';
import { C, T } from '../../ui/theme';

export default function Complaints() {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const [items, setItems] = useState<any[] | null>(null);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [raise, setRaise] = useState(false);
  const [view, setView] = useState<any>(null);
  const [thread, setThread] = useState<any[] | null>(null);
  const [reply, setReply] = useState('');

  const load = useCallback(async () => { setItems(must(await db.rpc('complaints', { p_society: s.society.id })) as any[]); }, [s.society.id]);
  useEffect(() => { load().catch(() => setItems([])); }, [load]);
  const openThread = async (t: any) => { setView(t); setThread(null); setReply(''); setThread(must(await db.rpc('complaint_thread', { p_ticket: t.id })) as any[]); };
  const setStatus = (t: any, status: string) => run(async () => { must(await db.from('tickets').update({ status }).eq('id', t.id)); toast('Updated'); await load(); await openThread({ ...t, status }); });
  const send = async () => {
    if (!reply.trim()) return;
    await run(async () => { must(await db.from('ticket_updates').insert({ ticket_id: view.id, body: reply.trim() })); setReply(''); await openThread(view); await load(); });
  };

  const shown = (items || []).filter((t) => filter === 'all' || t.status === 'open' || t.status === 'in_progress');
  return (
    <Screen back title="Complaints" onRefresh={load}
      right={s.writable ? <Pressable onPress={() => setRaise(true)} accessibilityLabel="Raise a complaint" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" color="#FFFFFF" /></Pressable> : undefined}>
      <Text style={[T.small, { marginBottom: 12 }]}>Issues are visible to every resident, so the same problem isn’t reported twice. Grievances go privately to the admins.</Text>
      <Segmented value={filter} onChange={setFilter} options={[['open', 'Open'], ['all', 'All']]} />
      {items === null ? <Text style={T.small}>Loading…</Text> : shown.length ? shown.map((t) => (
        <Card key={t.id} onPress={() => openThread(t)} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Text style={[T.bodyStrong, { flex: 1 }]}>{t.title}</Text>
            <Badge status={t.status} />
          </View>
          <Text style={[T.small, { marginTop: 6 }]}>{t.kind === 'grievance' ? 'Private grievance' : 'Issue'} · {t.category} · {t.raised_by}{t.unit_number ? `, flat ${t.unit_number}` : ''}</Text>
          <Text style={[T.small, { color: C.ink3 }]}>{timeLabel(t.created_at)}{t.replies ? ` · ${t.replies} repl${t.replies > 1 ? 'ies' : 'y'}` : ''}</Text>
        </Card>
      )) : <Empty icon="chat" title={filter === 'open' ? 'No open complaints' : 'No complaints yet'}>Tap + to raise one.</Empty>}

      <Sheet open={raise} onClose={() => setRaise(false)} title="Raise a complaint">
        {raise && <RaiseForm onDone={async () => { setRaise(false); await load(); }} />}
      </Sheet>

      <Sheet open={!!view} onClose={() => setView(null)} title={view?.title || ''}>
        {view && (
          <View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge status={view.status} />
              <Text style={T.small}>{view.kind === 'grievance' ? 'Private grievance' : 'Issue'} · {view.category} · {view.raised_by}{view.unit_number ? `, flat ${view.unit_number}` : ''}</Text>
            </View>
            {view.body ? <Text style={[T.body, { marginTop: 12 }]} selectable>{view.body}</Text> : null}
            {view.photo_path && <View style={{ marginTop: 10, flexDirection: 'row' }}><FileButton path={view.photo_path} label="View photo" getUrl={s.fileUrl} /></View>}
            <View style={{ marginTop: 16, gap: 10 }}>
              {thread === null ? <Text style={T.small}>Loading…</Text> : thread.map((x) => (
                <View key={x.id} style={{ backgroundColor: C.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.line }}>
                  <Text style={[T.small, { color: C.ink3 }]}>{x.author} · {timeLabel(x.created_at)}</Text>
                  {x.new_status ? <Text style={[T.small, { fontStyle: 'italic', marginTop: 2 }]}>Changed status to {String(x.new_status).replace('_', ' ')}</Text>
                    : <Text style={[T.body, { marginTop: 2 }]}>{x.body}</Text>}
                </View>
              ))}
            </View>
            {s.writable && (
              <View style={{ marginTop: 16 }}>
                <Field label="Reply" value={reply} onChangeText={setReply} multiline placeholder="Write a reply" />
                <Button title="Send reply" variant="secondary" busy={busy} onPress={send} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {s.isAdmin && view.status === 'open' && <Button title="Mark in progress" variant="secondary" small onPress={() => setStatus(view, 'in_progress')} />}
                  {s.isAdmin && (view.status === 'open' || view.status === 'in_progress') && <Button title="Mark resolved" icon="check" variant="good" small onPress={() => setStatus(view, 'resolved')} />}
                  {view.mine && view.status === 'resolved' && <Button title="Confirm it’s fixed" icon="check" variant="good" small onPress={() => setStatus(view, 'closed')} />}
                  {(view.mine || s.isAdmin) && (view.status === 'resolved' || view.status === 'closed') && <Button title="Reopen" variant="secondary" small onPress={() => setStatus(view, 'open')} />}
                </View>
              </View>
            )}
          </View>
        )}
      </Sheet>
    </Screen>
  );
}

function RaiseForm({ onDone }: { onDone: () => void }) {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const [kind, setKind] = useState<'issue' | 'grievance'>('issue');
  const [category, setCategory] = useState(TICKET_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [anon, setAnon] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setErr('');
    if (!title.trim()) { setErr('Say in a few words what the problem is.'); return; }
    await run(async () => {
      const path = await s.upload(photo, 'complaints');
      must(await db.from('tickets').insert({ society_id: s.society.id, kind, category, title: title.trim(), body: body.trim(), photo_path: path, anonymous: kind === 'grievance' && anon }));
      toast(kind === 'issue' ? 'Issue raised' : 'Grievance sent to the admins'); onDone();
    });
  };
  return (
    <View>
      <Segmented value={kind} onChange={setKind} options={[['issue', 'Issue (everyone sees)'], ['grievance', 'Grievance (private)']]} />
      <Text style={[T.small, { marginBottom: 14 }]}>{kind === 'issue' ? 'Something in the building that needs fixing, like a leak, a broken light or the lift.' : 'A concern for the admins only: about a neighbour, a vendor, or the accounts.'}</Text>
      <Text style={[T.label, { marginBottom: 8 }]}>Category</Text>
      <Chips value={category} onChange={setCategory} options={TICKET_CATEGORIES.map((c) => [c, c] as [string, string])} />
      <View style={{ height: 14 }} />
      <Field label="What’s the problem?" value={title} onChangeText={setTitle} placeholder="e.g. Water leaking on the 3rd floor stairs" />
      <Field label="Details" optional value={body} onChangeText={setBody} multiline />
      <PhotoField label="Photo" optional value={photo} onChange={setPhoto} />
      {kind === 'grievance' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <Text style={[T.label, { flex: 1 }]}>Don’t show my name or flat to the admins</Text>
          <Switch value={anon} onValueChange={setAnon} trackColor={{ true: C.brand, false: C.line }} thumbColor="#FFFFFF" />
        </View>
      )}
      <FormError>{err}</FormError>
      <Button title="Send" onPress={submit} busy={busy} />
    </View>
  );
}
