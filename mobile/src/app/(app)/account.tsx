import { useState } from 'react';
import { Text } from 'react-native';
import { useSociety } from '../../lib/society';
import { db, friendly, must } from '../../lib/supabase';
import { Button, Card, Field, FormError, Screen, Section, useRun, useToast } from '../../ui/kit';
import { C, T } from '../../ui/theme';

export default function Account() {
  const s = useSociety();
  const toast = useToast();
  const { busy, run } = useRun();
  const me = s.me!;
  const [name, setName] = useState(me.full_name || '');
  const [phone, setPhone] = useState(me.phone || '');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const save = async () => {
    if (phone.trim() && phone.replace(/\D/g, '').length < 10) { toast('Enter a 10-digit mobile number.', true); return; }
    await run(async () => {
      must(await db.from('members').update({ full_name: name.trim() || null, phone: phone.trim() || null }).eq('user_id', me.user_id));
      toast('Details saved'); await s.refresh('me', 'residents', 'names');
    });
  };
  const changePw = async () => {
    setPwErr('');
    if (p1.length < 8) { setPwErr('Use at least 8 characters.'); return; }
    if (p1 !== p2) { setPwErr('The two passwords don’t match.'); return; }
    setPwBusy(true);
    try { must(await db.auth.updateUser({ password: p1 }) as any); setP1(''); setP2(''); toast('Password changed'); } catch (e) { setPwErr(friendly(e)); } finally { setPwBusy(false); }
  };

  return (
    <Screen back title="My account" subtitle={`Signed in as ${me.login_id}`}>
      <Card>
        <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" hint="Shown to other residents next to your flat." />
        <Field label="WhatsApp number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="10-digit mobile number"
          hint={s.society.phone_visibility === 'all' ? 'Everyone in the building can see it on the Residents page.' : 'Only admins can see it, for reminders.'} />
        <Button title="Save details" onPress={save} busy={busy} />
      </Card>
      <Section title="Change password">
        <Card>
          <Field label="New password" value={p1} onChangeText={setP1} secureTextEntry autoComplete="new-password" hint="At least 8 characters." />
          <Field label="Type it again" value={p2} onChangeText={setP2} secureTextEntry autoComplete="new-password" />
          <FormError>{pwErr}</FormError>
          <Button title="Change password" variant="secondary" onPress={changePw} busy={pwBusy} />
        </Card>
      </Section>
      <Text style={[T.small, { color: C.ink3, textAlign: 'center', marginTop: 20 }]}>Forgot your password later? Any admin of your society can reset it.</Text>
    </Screen>
  );
}
