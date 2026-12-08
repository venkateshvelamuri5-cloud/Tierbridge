import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSociety } from '../../../lib/society';
import { Icon, IconName } from '../../../ui/Icon';
import { C, F } from '../../../ui/theme';

const label = (text: string) => ({ color }: { color: any }) => <Text style={{ fontFamily: F.semibold, fontSize: 11, lineHeight: 15, color: String(color), marginTop: 2 }}>{text}</Text>;
const icon = (name: IconName) => ({ color, focused }: { color: any; focused: boolean }) => <Icon name={name} size={24} color={String(color)} stroke={focused ? 2.3 : 1.8} />;

export default function TabsLayout() {
  const s = useSociety();
  const insets = useSafeAreaInsets();
  const toVerify = s.isAdmin ? s.payments.filter((p) => p.status === 'marked').length : 0;
  const toApprove = s.isAdmin ? s.expenses.filter((e) => e.status === 'pending').length : 0;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.brand,
        tabBarInactiveTintColor: C.ink3,
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.line, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6 },
        tabBarBadgeStyle: { backgroundColor: C.bad, fontFamily: F.bold, fontSize: 11 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarLabel: label('Home'), tabBarIcon: icon('home') }} />
      <Tabs.Screen name="pay" options={{ title: 'Pay', tabBarLabel: label('Pay'), tabBarIcon: icon('pay') }} />
      <Tabs.Screen name="payments" options={{ title: 'Payments', tabBarLabel: label('Payments'), tabBarIcon: icon('list'), tabBarBadge: toVerify || undefined }} />
      <Tabs.Screen name="expenses" options={{ title: 'Expenses', tabBarLabel: label('Expenses'), tabBarIcon: icon('receipt'), tabBarBadge: toApprove || undefined }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarLabel: label('More'), tabBarIcon: icon('more') }} />
    </Tabs>
  );
}
