import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useSession } from '../lib/session';
import { db, friendly, must } from '../lib/supabase';
import { Button, Field, FormError, Screen } from '../ui/kit';
import { C, T } from '../ui/theme';

export default function SetPassword() {
  const { session, passwordSet, signOut } = useSession();
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setErr('');
    if (p1.length < 8) { setErr('Use at least 8 characters.'); return; }
    if (p1 !== p2) { setErr('The two passwords don’t match.'); return; }
    setBusy(true);
    try {
      must(await db.auth.updateUser({ password: p1 }) as any);
      must(await db.from('members').update({ must_change_password: false }).eq('user_id', session!.user.id));
      passwordSet(); router.replace('/home');
    } catch (e) { setErr(friendly(e)); } finally { setBusy(false); }
  };

  return (
    <Screen title="Choose your password">
      <Text style={[T.body, { color: C.ink2, marginBottom: 20 }]}>You signed in with the first-time password. Choose your own so nobody else can sign in as your flat.</Text>
      <Field label="New password" value={p1} onChangeText={setP1} secureTextEntry autoComplete="new-password" textContentType="newPassword" hint="At least 8 characters." />
      <Field label="Type it again" value={p2} onChangeText={setP2} secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={save} />
      <FormError>{err}</FormError>
      <Button title="Save password" onPress={save} busy={busy} />
      <Button title="Sign out" variant="ghost" onPress={async () => { await signOut(); router.replace('/'); }} style={{ marginTop: 8 }} />
    </Screen>
  );
}
