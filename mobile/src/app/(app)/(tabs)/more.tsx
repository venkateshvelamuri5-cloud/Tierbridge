import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Text, View } from 'react-native';
import { WEB_URL } from '../../../lib/config';
import { dateLabel } from '../../../lib/format';
import { useSession } from '../../../lib/session';
import { useSociety } from '../../../lib/society';
import { Logo } from '../../../ui/Icon';
import { Badge, Card, confirm, Row, Screen, Section } from '../../../ui/kit';
import { C, T } from '../../../ui/theme';

export default function More() {
  const s = useSociety();
  const { signOut } = useSession();
  const st = s.society;
  const unit = s.me ? s.unitById(s.me.unit_id) : undefined;
  const web = (path: string) => WebBrowser.openBrowserAsync(`${WEB_URL}/${st.slug}${path}`);
  const out = async () => { if (await confirm('Sign out?', 'You’ll need your login ID and password to sign in again.', 'Sign out')) { await signOut(); router.replace('/'); } };

  return (
    <Screen title="More">
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Logo size={46} />
        <View style={{ flex: 1 }}>
          <Text style={T.h3}>{st.name}</Text>
          <Text style={T.small}>{st.city}{unit ? ` · Flat ${unit.number}, ${s.me?.role}` : ''}</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            <Badge status={s.writable ? st.status : 'read_only'} label={st.status === 'trial' && s.writable ? `Free trial until ${dateLabel(st.trial_ends_on)}` : undefined} />
            {s.isAdmin && <Badge status="admin" />}
          </View>
        </View>
      </Card>

      <Section title="Society">
        <Card style={{ paddingVertical: 2 }}>
          <Row icon="bell" title="Notice board" detail="Announcements from the admins" onPress={() => router.push('/notices')} />
          <Row icon="chat" title="Complaints and requests" detail="Raise an issue or a private grievance" onPress={() => router.push('/complaints')} />
          <Row icon="users" title="Residents" detail="Every flat, its owner and tenant" onPress={() => router.push('/residents')} />
          <Row icon="wallet" title="Pending dues" detail="Which flats owe how much" onPress={() => router.push('/dues')} />
          <Row icon="statement" title="Monthly statement" detail="Money in and out, month by month" onPress={() => router.push('/statement')} last />
        </Card>
      </Section>

      <Section title="You">
        <Card style={{ paddingVertical: 2 }}>
          <Row icon="user" title="My account" detail="Name, mobile number and password" onPress={() => router.push('/account')} last={!s.isAdmin} />
          {s.isAdmin && <Row icon="lock" title="Society settings" detail="Maintenance amount, UPI ID, logins. Opens tierbridge.in" onPress={() => web('/settings')} last />}
        </Card>
      </Section>

      <Section>
        <Card style={{ paddingVertical: 2 }}>
          <Row icon="logout" title="Sign out" onPress={out} right={<View />} last />
        </Card>
      </Section>
      <Text style={[T.small, { textAlign: 'center', color: C.ink3, marginTop: 24 }]}>Tierbridge {Constants.expoConfig?.version || ''} · by Kasha Tech Solutions</Text>
    </Screen>
  );
}
