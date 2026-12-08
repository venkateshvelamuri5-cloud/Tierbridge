import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WEB_URL } from '../lib/config';
import { Logo } from '../ui/Icon';
import { Button } from '../ui/kit';
import { C, F } from '../ui/theme';

// A small building at night: lit windows are flats that have paid.
const LIT = [
  [1, 1, 0], [1, 2, 1], [0, 1, 1], [1, 1, 2], [1, 0, 1],
];

export default function Welcome() {
  return (
    <View style={st.wrap}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={st.brand}><Logo size={34} bg="#FFFFFF" body={C.brand} /><Text style={st.brandWord}>Tierbridge</Text></View>
        <View style={st.art}>
          <View style={st.tower}>
            {LIT.map((floor, i) => (
              <View key={i} style={st.floor}>
                {floor.map((w, j) => <View key={j} style={[st.win, w === 1 && st.lit, w === 2 && st.wait]} />)}
              </View>
            ))}
            <View style={st.door} />
          </View>
        </View>
        <View style={st.copy}>
          <Text style={st.h1}>Your society’s maintenance, open to every flat.</Text>
          <Text style={st.p}>Pay by UPI, see who has paid, and where every rupee went, with the bills to prove it.</Text>
        </View>
        <View style={st.actions}>
          <Button title="Find my society" icon="search" variant="inverse" onPress={() => router.push('/find')} />
          <Button title="New society? Start a free trial" variant="onBrand" onPress={() => { WebBrowser.openBrowserAsync(`${WEB_URL}/start`); }} style={{ marginTop: 6 }} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.brand },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingTop: 12 },
  brandWord: { fontFamily: F.heavy, fontSize: 20, color: '#FFFFFF', letterSpacing: -0.3 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 },
  tower: { width: 176, backgroundColor: '#123F4A', borderTopLeftRadius: 14, borderTopRightRadius: 14, padding: 14, paddingBottom: 0, gap: 10 },
  floor: { flexDirection: 'row', gap: 10 },
  win: { flex: 1, height: 30, borderRadius: 6, backgroundColor: '#2B4E59' },
  lit: { backgroundColor: C.lit },
  wait: { backgroundColor: '#FBEFD0', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B07A12' },
  door: { alignSelf: 'center', width: 40, height: 34, backgroundColor: '#0B2E36', borderTopLeftRadius: 8, borderTopRightRadius: 8, marginTop: 4 },
  copy: { paddingHorizontal: 24, paddingTop: 28, borderTopWidth: 2, borderTopColor: 'rgba(255,255,255,0.18)', marginHorizontal: 0 },
  h1: { fontFamily: F.heavy, fontSize: 30, lineHeight: 36, color: '#FFFFFF', letterSpacing: -0.6 },
  p: { fontFamily: F.regular, fontSize: 16, lineHeight: 24, color: 'rgba(255,255,255,0.85)', marginTop: 12 },
  actions: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 12 },
});
