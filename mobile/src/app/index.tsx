import { Redirect } from 'expo-router';
import { useSession } from '../lib/session';

export default function Index() {
  const { status, society } = useSession();
  if (status === 'ready') return <Redirect href="/home" />;
  if (status === 'needs-password') return <Redirect href="/set-password" />;
  return <Redirect href={society ? '/sign-in' : '/welcome'} />;
}
