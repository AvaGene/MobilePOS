import { useEffect, useState } from 'react';
import { Alert, BackHandler, Button, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { deleteProduct, saveProduct, searchProducts } from './db';

const peso = (c) => `₱${(c / 100).toFixed(2)}`;

export default function ProductsScreen({ newBarcode, setCart }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState(() => searchProducts());
  const [form, setForm] = useState(
    newBarcode != null ? { name: '', price: '', barcode: newBarcode } : null
  ); // null = list view
  const formOpen = form !== null;

  useEffect(() => {
    if (!formOpen) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setForm(null);
      setScanning(false);
      return true;
    });
    return () => subscription.remove();
  }, [formOpen]);

  const refresh = (text = query) => setProducts(searchProducts(text));
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  const closeForm = () => {
    setScanning(false);
    setForm(null);
  };

  const toggleScanner = async () => {
    if (scanning) {
      setScanning(false);
      return;
    }
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert('Camera needed', 'Allow camera access to scan a product barcode.');
        return;
      }
    }
    setScanning(true);
  };

  const onBarcodeScanned = ({ data }) => {
    console.log('[barcode] scanned for product:', data);
    setForm((current) => ({ ...current, barcode: String(data ?? '') }));
    setScanning(false);
  };

  const save = () => {
    const name = form.name.trim();
    const price = Math.round(Number(form.price) * 100);
    if (!name || !form.price.trim() || !(price >= 0)) {
      return Alert.alert('Check the details', 'Enter a name and a valid price.');
    }
    try {
      const barcode = String(form.barcode ?? '').trim();
      saveProduct({ id: form.id, barcode, name, price });
      if (form.id) {
        setCart((items) => items.map((item) =>
          item.id === form.id ? { ...item, barcode: barcode || null, name, price } : item
        ));
      }
    } catch (error) {
      console.error('[product] save failed:', error);
      return Alert.alert('Not saved', 'Check whether this barcode is already assigned, then try again.');
    }
    closeForm();
    refresh();
  };

  const remove = () =>
    Alert.alert('Delete product?', form.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            deleteProduct(form.id);
            setCart((items) => items.filter((item) => item.id !== form.id));
            closeForm();
            refresh();
          } catch (error) {
            console.error('[product] delete failed:', error);
            Alert.alert('Not deleted', 'The product could not be deleted. Please try again.');
          }
        },
      },
    ]);

  if (form) {
    return (
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={s.formScroll}
          contentContainerStyle={s.formContent}
          keyboardShouldPersistTaps="handled"
        >
          <TextInput style={s.input} placeholder="Name" value={form.name} onChangeText={set('name')} />
          <TextInput style={s.input} placeholder="Price" keyboardType="decimal-pad" value={form.price} onChangeText={set('price')} />
          <TextInput style={s.input} placeholder="Barcode (optional)" keyboardType="number-pad" value={form.barcode} onChangeText={set('barcode')} />
          <Pressable style={s.scanButton} onPress={toggleScanner}>
            <Ionicons name={scanning ? 'close-outline' : 'barcode-outline'} size={22} color="#fff" />
            <Text style={s.scanButtonText}>{scanning ? 'Stop scanning' : 'Scan barcode'}</Text>
          </Pressable>
          {scanning && (
            <CameraView
              style={s.camera}
              onBarcodeScanned={onBarcodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
            />
          )}
          <Button title="Save product" onPress={save} />
          {form.id && <Button title="Delete product" color="#b00020" onPress={remove} />}
          <Button title="Cancel" color="#666" onPress={closeForm} />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={s.screen}>
      <TextInput style={s.input} placeholder="Search products" value={query}
        onChangeText={(t) => { setQuery(t); refresh(t); }} />
      <Button title="Add product" onPress={() => setForm({ name: '', price: '', barcode: '' })} />
      <FlatList
        data={products}
        keyExtractor={(p) => String(p.id)}
        ListEmptyComponent={<Text style={s.empty}>No products found.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.row} onPress={() => setForm({
            id: item.id, name: item.name, price: (item.price / 100).toFixed(2), barcode: item.barcode ?? '',
          })}>
            <View style={s.productInfo}>
              <Text style={s.name}>{item.name}</Text>
              {item.barcode && <Text style={s.barcode}>Barcode: {item.barcode}</Text>}
            </View>
            <Text style={s.price}>{peso(item.price)}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 12 },
  formScroll: { flex: 1 },
  formContent: { gap: 12, paddingBottom: 16 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16, color: '#000' },
  scanButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 8, padding: 12, backgroundColor: '#135ba1' },
  scanButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  camera: { height: 220, borderRadius: 8, overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: '#ddd' },
  productInfo: { flex: 1 },
  name: { fontSize: 16 },
  barcode: { color: '#666', fontSize: 12, marginTop: 4 },
  price: { fontSize: 16, fontWeight: '600' },
  empty: { textAlign: 'center', color: '#666', marginTop: 24 },
});