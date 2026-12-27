import { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import ActionButton from './components/ActionButton';
import { colors } from './theme';
import { deleteProduct, saveProduct, searchProducts } from './db';

const peso = (c) => `₱${(c / 100).toFixed(2)}`;

export default function ProductsScreen({ newBarcode, setCart }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState(() => searchProducts());
  const [form, setForm] = useState(
    newBarcode != null ? { name: '', price: '', barcode: newBarcode } : null
  );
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
          } catch (error) {
            console.error('[product] delete failed:', error);
            Alert.alert('Not deleted', 'The product could not be deleted. Please try again.');
            return;
          }
          setCart((items) => items.filter((item) => item.id !== form.id));
          setProducts((items) => items.filter((item) => item.id !== form.id));
          closeForm();
        },
      },
    ]);

  if (form) {
    return (
      <KeyboardAvoidingView style={s.formScreen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={s.formContent}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable style={s.backButton} onPress={closeForm}>
            <Ionicons name="arrow-back" size={21} color={colors.main} />
            <Text style={s.backText}>Products</Text>
          </Pressable>
          <View style={s.formHeading}>
            <Text style={s.heading}>{form.id ? 'Edit product' : 'New product'}</Text>
            <Text style={s.subtitle}>Add the details for this item.</Text>
          </View>
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Product name</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Green tea"
              placeholderTextColor={colors.muted}
              value={form.name}
              onChangeText={set('name')}
            />
          </View>
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Price</Text>
            <View style={s.moneyInput}>
              <Text style={s.currency}>₱</Text>
              <TextInput
                style={s.moneyTextInput}
                placeholder="0.00"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                value={form.price}
                onChangeText={set('price')}
              />
            </View>
          </View>
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Barcode <Text style={s.optional}>(optional)</Text></Text>
            <TextInput
              style={s.input}
              placeholder="Enter or scan barcode"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              value={form.barcode}
              onChangeText={set('barcode')}
            />
          </View>
          <ActionButton
            title={scanning ? 'Stop scanning' : 'Scan barcode'}
            iconName={scanning ? 'close-outline' : 'barcode-outline'}
            variant="accent"
            onPress={toggleScanner}
          />
          {scanning && (
            <View style={s.cameraFrame}>
              <CameraView
                style={s.camera}
                onBarcodeScanned={onBarcodeScanned}
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
              />
            </View>
          )}
          <View style={s.formActions}>
            <ActionButton title="Save product" iconName="checkmark-circle-outline" large onPress={save} />
            {form.id && (
              <ActionButton title="Delete product" variant="danger" iconName="trash-outline" onPress={remove} />
            )}
            <ActionButton title="Cancel" variant="secondary" onPress={closeForm} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={s.screen}>
      <View style={s.pageHeading}>
        <View>
          <Text style={s.heading}>Products</Text>
          <Text style={s.subtitle}>Keep your catalog up to date.</Text>
        </View>
        <Pressable style={s.addButton} onPress={() => setForm({ name: '', price: '', barcode: '' })}>
          <Ionicons name="add" size={23} color={colors.text} />
          <Text style={s.addButtonText}>Add</Text>
        </Pressable>
      </View>
      <View style={s.searchBox}>
        <Ionicons name="search-outline" size={21} color={colors.muted} />
        <TextInput
          style={s.searchInput}
          placeholder="Search products"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={(text) => { setQuery(text); refresh(text); }}
        />
        {query.length > 0 && (
          <Pressable onPress={() => { setQuery(''); refresh(''); }} accessibilityLabel="Clear product search">
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>
      <FlatList
        data={products}
        keyExtractor={(product) => String(product.id)}
        contentContainerStyle={products.length === 0 ? s.emptyList : s.productList}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <View style={s.emptyIcon}>
              <Ionicons name="pricetags-outline" size={32} color={colors.main} />
            </View>
            <Text style={s.emptyTitle}>{query ? 'No products found' : 'Your catalog is empty'}</Text>
            <Text style={s.emptyText}>
              {query ? 'Try a different search.' : 'Add your first product to start selling.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={s.productCard}
            onPress={() => setForm({
              id: item.id,
              name: item.name,
              price: (item.price / 100).toFixed(2),
              barcode: item.barcode ?? '',
            })}
          >
            <View style={s.productIcon}>
              <Ionicons name="cube-outline" size={22} color={colors.main} />
            </View>
            <View style={s.productCopy}>
              <Text style={s.productName}>{item.name}</Text>
              {item.barcode
                ? <Text style={s.barcode}>Barcode · {item.barcode}</Text>
                : <Text style={s.barcode}>No barcode</Text>}
            </View>
            <View style={s.priceBadge}>
              <Text style={s.price}>{peso(item.price)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color={colors.muted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, gap: 14, padding: 16, backgroundColor: colors.background },
  pageHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { color: colors.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 },
  addButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingHorizontal: 13, backgroundColor: colors.accent },
  addButtonText: { color: colors.text, fontWeight: '700', fontSize: 15 },
  searchBox: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 15, backgroundColor: colors.card },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  productList: { gap: 10, paddingBottom: 18 },
  productCard: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 17, backgroundColor: colors.card },
  productIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.mainTint },
  productCopy: { flex: 1 },
  productName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  barcode: { color: colors.muted, fontSize: 12, marginTop: 4 },
  priceBadge: { borderRadius: 11, paddingHorizontal: 9, paddingVertical: 7, backgroundColor: colors.accent },
  price: { color: colors.text, fontSize: 13, fontWeight: '800' },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  emptyState: { alignItems: 'center', padding: 25 },
  emptyIcon: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: colors.mainTint },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 14 },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 5 },
  formScreen: { flex: 1, backgroundColor: colors.background },
  formContent: { gap: 15, padding: 16, paddingBottom: 30 },
  backButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 7 },
  backText: { color: colors.main, fontWeight: '700', fontSize: 15 },
  formHeading: { marginBottom: 2 },
  fieldGroup: { gap: 7 },
  fieldLabel: { color: colors.text, fontSize: 14, fontWeight: '700' },
  optional: { color: colors.muted, fontWeight: '400' },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, color: colors.text, fontSize: 16, backgroundColor: colors.card },
  moneyInput: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, backgroundColor: colors.card },
  currency: { color: colors.main, fontSize: 18, fontWeight: '700' },
  moneyTextInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  cameraFrame: { height: 220, overflow: 'hidden', borderRadius: 17, backgroundColor: colors.text },
  camera: { flex: 1 },
  formActions: { gap: 10, marginTop: 3 },
});
