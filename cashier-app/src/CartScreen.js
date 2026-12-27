import { useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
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
import { findByBarcode, saveSale, searchProducts } from './db';

const peso = (c) => `₱${(c / 100).toFixed(2)}`;

export default function CartScreen({ cart, setCart, onNewBarcode }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState('');
  const [cash, setCash] = useState('');
  const [paymentVisible, setPaymentVisible] = useState(false);
  const last = useRef({ code: null, time: 0 });

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const paid = Math.round(Number(cash) * 100) || 0;
  const results = query.trim() ? searchProducts(query.trim()).slice(0, 5) : [];

  const change = (product, step) =>
    setCart((items) => {
      if (!items.some((item) => item.id === product.id)) return [...items, { ...product, quantity: 1 }];
      return items
        .map((item) => (item.id === product.id ? { ...item, quantity: item.quantity + step } : item))
        .filter((item) => item.quantity > 0);
    });

  const onScan = ({ data }) => {
    const now = Date.now();
    const repeat = data === last.current.code && now - last.current.time < 1500;
    last.current = { code: data, time: now };
    if (repeat) return;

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
    try {
      saveSale(cart, total, paid);
    } catch (error) {
      console.error('[checkout] save failed:', error);
      return Alert.alert(
        'Sale not saved',
        'The sale could not be saved. Your cart is still available; please try again.'
      );
    }
    setPaymentVisible(false);
    Keyboard.dismiss();
    Alert.alert('Sale saved', `Change: ${peso(paid - total)}`);
    setCart([]);
    setCash('');
  };

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <Pressable style={s.scanButton} onPress={toggleScanner}>
        <View style={s.scanIcon}>
          <Ionicons name={scanning ? 'close-outline' : 'barcode-outline'} size={27} color={colors.white} />
        </View>
        <View style={s.scanCopy}>
          <Text style={s.scanTitle}>{scanning ? 'Close scanner' : 'Scan'}</Text>
          <Text style={s.scanHint}>{scanning ? 'Return to your cart' : 'Scan a product barcode'}</Text>
        </View>
        <Ionicons name="arrow-forward" size={21} color={colors.white} />
      </Pressable>
      {scanning && (
        <View style={s.cameraFrame}>
          <CameraView
            style={s.camera}
            onBarcodeScanned={onScan}
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
          />
        </View>
      )}
      <View style={s.searchBox}>
        <Ionicons name="search-outline" size={21} color={colors.muted} />
        <TextInput
          style={s.searchInput}
          placeholder="Search products"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear product search">
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>
      {query.trim().length > 0 && (
        <View style={s.searchResults}>
          {results.length > 0 ? results.map((product) => (
            <Pressable
              key={product.id}
              style={s.searchResult}
              onPress={() => { change(product, 1); setQuery(''); }}
            >
              <View style={s.resultIcon}>
                <Ionicons name="pricetag-outline" size={17} color={colors.main} />
              </View>
              <Text style={s.resultName} numberOfLines={1}>{product.name}</Text>
              <Text style={s.resultPrice}>{peso(product.price)}</Text>
            </Pressable>
          )) : (
            <Text style={s.noResults}>No products match that search.</Text>
          )}
        </View>
      )}
      <FlatList
        style={s.cartList}
        contentContainerStyle={cart.length === 0 ? s.emptyList : s.cartItems}
        data={cart}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <View style={s.emptyIcon}>
              <Ionicons name="basket-outline" size={34} color={colors.main} />
            </View>
            <Text style={s.emptyTitle}>Your cart is ready</Text>
            <Text style={s.emptyText}>Scan a barcode or search for a product to get started.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.cartCard}>
            <View style={s.productIcon}>
              <Ionicons name="cube-outline" size={22} color={colors.main} />
            </View>
            <View style={s.productCopy}>
              <Text style={s.productName}>{item.name}</Text>
              <Text style={s.productMeta}>{peso(item.price)} each</Text>
              <Text style={s.lineTotal}>{peso(item.price * item.quantity)}</Text>
            </View>
            <View style={s.quantityControl}>
              <Pressable
                style={s.quantityButton}
                onPress={() => change(item, -1)}
                accessibilityLabel={`Remove one ${item.name}`}
              >
                <Ionicons name="remove" size={19} color={colors.text} />
              </Pressable>
              <Text style={s.quantity}>{item.quantity}</Text>
              <Pressable
                style={s.quantityButton}
                onPress={() => change(item, 1)}
                accessibilityLabel={`Add one ${item.name}`}
              >
                <Ionicons name="add" size={19} color={colors.text} />
              </Pressable>
            </View>
          </View>
        )}
      />
      <View style={s.bottomPanel}>
        <View style={s.totalRow}>
          <View>
            <Text style={s.totalLabel}>Total</Text>
            <Text style={s.itemCount}>{cart.reduce((sum, item) => sum + item.quantity, 0)} items</Text>
          </View>
          <Text style={s.total}>{peso(total)}</Text>
        </View>
        <ActionButton
          title="Continue to payment"
          iconName="card-outline"
          variant="accent"
          large
          disabled={cart.length === 0}
          onPress={() => setPaymentVisible(true)}
        />
      </View>
      <Modal
        visible={paymentVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPaymentVisible(false)}
      >
        <KeyboardAvoidingView
          style={s.paymentOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => { Keyboard.dismiss(); setPaymentVisible(false); }}
            accessibilityLabel="Close payment"
          />
          <View style={s.paymentSheet}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={s.paymentScroll}
              contentContainerStyle={s.paymentScrollContent}
            >
              <ScrollPayment
                cash={cash}
                setCash={setCash}
                total={total}
                paid={paid}
                onClose={() => { Keyboard.dismiss(); setPaymentVisible(false); }}
                onCheckout={checkout}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function ScrollPayment({ cash, setCash, total, paid, onClose, onCheckout }) {
  return (
    <View style={s.paymentContent}>
      <View style={s.sheetHandle} />
      <View style={s.paymentHeader}>
        <View>
          <Text style={s.paymentTitle}>Payment</Text>
          <Text style={s.paymentSubtitle}>Enter the cash received</Text>
        </View>
        <Pressable style={s.closeButton} onPress={onClose} accessibilityLabel="Close payment">
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
      </View>
      <View style={s.dueCard}>
        <Text style={s.dueLabel}>Amount due</Text>
        <Text style={s.dueAmount}>{peso(total)}</Text>
      </View>
      <Text style={s.fieldLabel}>Cash received</Text>
      <View style={s.cashInputWrap}>
        <Text style={s.currencyPrefix}>₱</Text>
        <TextInput
          style={s.cashInput}
          placeholder="0.00"
          placeholderTextColor={colors.muted}
          keyboardType="decimal-pad"
          value={cash}
          onChangeText={setCash}
          autoFocus
        />
      </View>
      <View style={s.changeRow}>
        <Text style={s.changeLabel}>Change</Text>
        <Text style={s.changeAmount}>{peso(Math.max(paid - total, 0))}</Text>
      </View>
      <ActionButton title="Complete sale" iconName="checkmark-circle-outline" large onPress={onCheckout} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 12, backgroundColor: colors.background },
  scanButton: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, paddingHorizontal: 16, backgroundColor: colors.main },
  scanIcon: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: colors.mainGlass },
  scanCopy: { flex: 1 },
  scanTitle: { color: colors.white, fontSize: 20, fontWeight: '800' },
  scanHint: { color: colors.white, opacity: 0.82, fontSize: 13, marginTop: 2 },
  cameraFrame: { height: 185, overflow: 'hidden', borderRadius: 18, backgroundColor: colors.text },
  camera: { flex: 1 },
  searchBox: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 15, backgroundColor: colors.card },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  searchResults: { gap: 7 },
  searchResult: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, borderRadius: 13, backgroundColor: colors.card },
  resultIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: colors.mainTint },
  resultName: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  resultPrice: { color: colors.main, fontWeight: '700' },
  noResults: { padding: 12, borderRadius: 12, backgroundColor: colors.card, color: colors.muted },
  cartList: { flex: 1 },
  cartItems: { gap: 9, paddingBottom: 8 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  emptyState: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 28 },
  emptyIcon: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: colors.mainTint },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 14 },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 5 },
  cartCard: { minHeight: 90, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 17, backgroundColor: colors.card },
  productIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.mainTint },
  productCopy: { flex: 1 },
  productName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  productMeta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  lineTotal: { color: colors.main, fontSize: 14, fontWeight: '700', marginTop: 3 },
  quantityControl: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quantityButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: colors.accent },
  quantity: { color: colors.text, fontSize: 15, fontWeight: '700', minWidth: 18, textAlign: 'center' },
  bottomPanel: { gap: 12, padding: 15, borderRadius: 20, backgroundColor: colors.card },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { color: colors.text, fontSize: 16, fontWeight: '700' },
  itemCount: { color: colors.muted, fontSize: 12, marginTop: 2 },
  total: { color: colors.main, fontSize: 32, fontWeight: '800' },
  paymentOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  paymentSheet: { maxHeight: '92%', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24, backgroundColor: colors.background },
  paymentScroll: { flexShrink: 1 },
  paymentScrollContent: { gap: 13 },
  paymentContent: { gap: 13 },
  sheetHandle: { width: 42, height: 5, alignSelf: 'center', borderRadius: 4, backgroundColor: colors.border },
  paymentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  paymentTitle: { color: colors.text, fontSize: 23, fontWeight: '800' },
  paymentSubtitle: { color: colors.muted, fontSize: 14, marginTop: 2 },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.card },
  dueCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, borderRadius: 16, backgroundColor: colors.card },
  dueLabel: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  dueAmount: { color: colors.main, fontSize: 22, fontWeight: '800' },
  fieldLabel: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: -7 },
  cashInputWrap: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 15, backgroundColor: colors.card },
  currencyPrefix: { color: colors.main, fontSize: 20, fontWeight: '700' },
  cashInput: { flex: 1, color: colors.text, fontSize: 22, paddingVertical: 10 },
  changeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 },
  changeLabel: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  changeAmount: { color: colors.main, fontSize: 19, fontWeight: '800' },
});
