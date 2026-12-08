import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSession } from '../lib/session';
import { Button, Card, Field, FormError, Screen } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { C, T } from '../ui/theme';

export default function SignIn() {
  const { society, signIn, chooseSociety } = useSession();
  const [login, setLogin] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(''); setBusy(true);
    try { await signIn(login, pw); router.replace('/'); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const change = async () => { await chooseSociety(null); router.replace('/find'); };

  return (
    <Screen back title="Sign in">
      {society && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="home" color={C.brand} /></View>
          <View style={{ flex: 1 }}><Text style={T.bodyStrong}>{society.name}</Text><Text style={T.small}>{society.city}</Text></View>
          <Pressable onPress={change} hitSlop={10}><Text style={[T.smallStrong, { color: C.brand }]}>Change</Text></Pressable>
        </Card>
      )}
      <Field label="Login ID" value={login} onChangeText={setLogin} placeholder="e.g. 101-owner" autoCapitalize="none" autoCorrect={false}
        autoComplete="username" textContentType="username" hint="Your flat number, then -owner or -tenant." returnKeyType="next" />
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry={!show} autoCapitalize="none" autoComplete="password" textContentType="password"
        hint="First time? Your password is your login ID." returnKeyType="go" onSubmitEditing={submit} />
      <Pressable onPress={() => setShow(!show)} style={{ marginTop: -6, marginBottom: 16 }}><Text style={[T.smallStrong, { color: C.brand }]}>{show ? 'Hide password' : 'Show password'}</Text></Pressable>
      <FormError>{err}</FormError>
      <Button title="Sign in" onPress={submit} busy={busy} />
      <Text style={[T.small, { textAlign: 'center', marginTop: 18 }]}>Forgot your password? Ask one of your society’s admins to reset it.</Text>
    </Screen>
  );
}
