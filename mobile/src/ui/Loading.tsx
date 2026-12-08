import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Logo } from './Icon';
import { C, F } from './theme';

// Matches the native splash screen, so opening the app feels like one continuous moment.
export function BrandLoading({ message }: { message?: string }) {
  return (
    <View style={st.wrap}>
      <Logo size={88} bg="#FFFFFF" body={C.brand} />
      <Text style={st.word}>Tierbridge</Text>
      <ActivityIndicator color="#FFFFFF" style={{ marginTop: 28 }} />
      {message ? <Text style={st.msg}>{message}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', padding: 24 },
  word: { fontFamily: F.heavy, fontSize: 26, color: '#FFFFFF', marginTop: 16, letterSpacing: -0.4 },
  msg: { fontFamily: F.medium, fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 12, textAlign: 'center' },
});
