import { useRef, useState } from 'react';
import { Alert, Button, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { findByBarcode, saveSale, searchProducts } from './db';

const peso = (c) => `₱${(c / 100).toFixed(2)}`;

export default function CartScreen({ cart, setCart, onNewBarcode }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState('');
  const [cash, setCash] = useState('');
  const last = useRef({ code: null, time: 0 });

  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const paid = Math.round(Number(cash) * 100) || 0;
  const results = query.trim() ? searchProducts(query.trim()).slice(0, 5) : [];

  const change = (product, step) =>
    setCart((items) => {
      if (!items.some((i) => i.id === product.id)) return [...items, { ...product, quantity: 1 }];
      return items
        .map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + step } : i))
        .filter((i) => i.quantity > 0);
    });

  const onScan = ({ data }) => {
    const now = Date.now();
    // A barcode held in view counts once. Move it away for 1.5 s to add another.
    const repeat = data === last.current.code && now - last.current.time < 1500;
    last.current = { code: data, time: now };
    if (repeat) return;

    console.log('[barcode] scanned:', data);
    const product = findByBarcode(data);
    if (product) return change(product, 1);
    setScanning(false);
    Alert.alert('Unknown barcode', data, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Add product', onPress: () => onNewBarcode(data) },
    ]);
  };

  const toggleScanner = async () => {
    if (!scanning && !permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) return Alert.alert('Camera needed', 'Allow camera access to scan.');
    }
    setScanning(!scanning);
  };

  const checkout = () => {
    if (paid < total) return Alert.alert('Not enough cash', `Short by ${peso(total - paid)}`);
    saveSale(cart, total, paid);
    Alert.alert('Sale saved', `Change: ${peso(paid - total)}`);
    setCart([]);
    setCash('');
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      <Button title={scanning ? 'Close scanner' : 'Scan barcode'} onPress={toggleScanner} />
      {scanning && (
        <CameraView style={s.camera} onBarcodeScanned={onScan}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }} />
      )}
      <TextInput style={s.input} placeholder="Search product to add" value={query} onChangeText={setQuery} />
      {results.map((p) => (
        <Pressable key={p.id} style={s.row} onPress={() => { change(p, 1); setQuery(''); }}>
          <Text style={s.name}>{p.name}</Text>
          <Text>{peso(p.price)}</Text>
        </Pressable>
      ))}
      <FlatList
        data={cart}
        keyExtractor={(i) => String(i.id)}
        ListEmptyComponent={<Text style={s.empty}>Scan or search to add items.</Text>}
        renderItem={({ item }) => (
          <View style={s.row}>
            <Text style={s.name}>{item.name}{'\n'}{peso(item.price * item.quantity)}</Text>
            <Button title="−" onPress={() => change(item, -1)} />
            <Text style={s.qty}>{item.quantity}</Text>
            <Button title="+" onPress={() => change(item, 1)} />
          </View>
        )}
      />
      <Text style={s.total}>Total: {peso(total)}</Text>
      <TextInput style={s.input} placeholder="Cash received" keyboardType="decimal-pad" value={cash} onChangeText={setCash} />
      <Text style={s.name}>Change: {peso(Math.max(paid - total, 0))}</Text>
      <Button title="Complete sale" onPress={checkout} disabled={cart.length === 0} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 10 },
  camera: { height: 200 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16, color: '#000' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: '#ddd' },
  name: { flex: 1, fontSize: 16 },
  qty: { fontSize: 18, minWidth: 28, textAlign: 'center' },
  total: { fontSize: 24, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#666', marginTop: 24 },
});