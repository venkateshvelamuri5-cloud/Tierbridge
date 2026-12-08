import { Redirect, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../../lib/session';
import { loadSociety, SocietyProvider } from '../../lib/society';
import { friendly } from '../../lib/supabase';
import { Button } from '../../ui/kit';
import { BrandLoading } from '../../ui/Loading';
import { C } from '../../ui/theme';

export default function AppLayout() {
  const { status, session, society, signOut } = useSession();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadSociety>> | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!session || !society) return;
    setErr('');
    try { setData(await loadSociety(society.slug, session.user.id)); } catch (e) { setErr(friendly(e)); }
  }, [session, society]);
  useEffect(() => { if (status === 'ready') load(); }, [status, load]);

  if (status !== 'ready') return <Redirect href="/" />;
  if (err) return (
    <View style={{ flex: 1 }}>
      <BrandLoading message={err} />
      <View style={{ position: 'absolute', left: 24, right: 24, bottom: 48, gap: 10 }}>
        <Button title="Try again" variant="inverse" onPress={load} />
        <Button title="Sign out" variant="onBrand" onPress={signOut} />
      </View>
    </View>
  );
  if (!data) return <BrandLoading />;
  return (
    <SocietyProvider initial={data} userId={session!.user.id}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }} />
    </SocietyProvider>
  );
}
