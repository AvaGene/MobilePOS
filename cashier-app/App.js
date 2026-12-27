import { useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDb, pruneExpiredSales } from './src/db';
import CartScreen from './src/CartScreen';
import ProductsScreen from './src/ProductsScreen';
import SalesHistoryScreen from './src/SalesHistoryScreen';
import BackupScreen from './src/BackupScreen';

initDb();
pruneExpiredSales();

export default function App() {
  const [tab, setTab] = useState('cart');
  const [cart, setCart] = useState([]);
  const [newBarcode, setNewBarcode] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const drawerOffset = useRef(new Animated.Value(-290)).current;
  const { width: screenWidth } = useWindowDimensions();
  const drawerWidth = Math.min(290, screenWidth * 0.85);

  const closeDrawer = () => {
    if (!drawerVisible) return;
    Animated.timing(drawerOffset, {
      toValue: -drawerWidth,
      duration: 200,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setDrawerVisible(false);
    });
  };

  const open = (next, barcode = null) => {
    setNewBarcode(barcode);
    setTab(next);
    closeDrawer();
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.app}>
        <View style={s.header}>
          <Pressable style={s.menuButton} onPress={() => setDrawerVisible(true)} accessibilityLabel="Open navigation menu">
            <Ionicons name="menu-outline" size={28} color="#fff" />
          </Pressable>
          <Image source={require('./assets/icon.png')} style={s.logo} />
          <Text style={s.title}>Mobile POS</Text>
        </View>
        <View style={s.content}>
          {tab === 'cart' ? (
            <CartScreen cart={cart} setCart={setCart} onNewBarcode={(code) => open('products', code)} />
          ) : tab === 'products' ? (
            <ProductsScreen newBarcode={newBarcode} setCart={setCart} />
          ) : tab === 'sales' ? (
            <SalesHistoryScreen />
          ) : (
            <BackupScreen setCart={setCart} />
          )}
        </View>
        <Modal
          visible={drawerVisible}
          transparent
          animationType="none"
          onShow={() => {
            drawerOffset.setValue(-drawerWidth);
            Animated.timing(drawerOffset, {
              toValue: 0,
              duration: 220,
              useNativeDriver: true,
            }).start();
          }}
          onRequestClose={closeDrawer}
        >
          <View style={s.drawerOverlay}>
            <Pressable style={s.scrim} onPress={closeDrawer} />
            <Animated.View style={[s.drawer, { width: drawerWidth, transform: [{ translateX: drawerOffset }] }]}>
              <View style={s.drawerBrand}>
                <Image source={require('./assets/icon.png')} style={s.drawerLogo} />
                <Text style={s.drawerTitle}>Mobile POS</Text>
              </View>
              <Pressable
                style={[s.drawerItem, tab === 'cart' && s.activeDrawerItem]}
                onPress={() => open('cart')}
              >
                <Ionicons name="cart-outline" size={24} color={tab === 'cart' ? '#1677d2' : '#555'} />
                <Text style={[s.drawerLabel, tab === 'cart' && s.activeDrawerLabel]}>Cart</Text>
              </Pressable>
              <Pressable
                style={[s.drawerItem, tab === 'products' && s.activeDrawerItem]}
                onPress={() => open('products')}
              >
                <Ionicons name="pricetag-outline" size={24} color={tab === 'products' ? '#1677d2' : '#555'} />
                <Text style={[s.drawerLabel, tab === 'products' && s.activeDrawerLabel]}>Products</Text>
              </Pressable>
              <Pressable
                style={[s.drawerItem, tab === 'sales' && s.activeDrawerItem]}
                onPress={() => open('sales')}
              >
                <Ionicons name="receipt-outline" size={24} color={tab === 'sales' ? '#1677d2' : '#555'} />
                <Text style={[s.drawerLabel, tab === 'sales' && s.activeDrawerLabel]}>Sales History</Text>
              </Pressable>
              <Pressable
                style={[s.drawerItem, tab === 'backup' && s.activeDrawerItem]}
                onPress={() => open('backup')}
              >
                <Ionicons name="cloud-download-outline" size={24} color={tab === 'backup' ? '#1677d2' : '#555'} />
                <Text style={[s.drawerLabel, tab === 'backup' && s.activeDrawerLabel]}>Backup</Text>
              </Pressable>
            </Animated.View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#fff' },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, backgroundColor: '#135ba1' },
  menuButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 36, height: 36, borderRadius: 8 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  content: { flex: 1 },
  drawerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  scrim: { ...StyleSheet.absoluteFillObject },
  drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, paddingHorizontal: 16, paddingTop: 32, backgroundColor: '#fff', elevation: 16 },
  drawerBrand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingBottom: 24 },
  drawerLogo: { width: 48, height: 48, borderRadius: 10 },
  drawerTitle: { fontSize: 20, fontWeight: '700', color: '#222' },
  drawerItem: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 14, borderRadius: 10 },
  activeDrawerItem: { backgroundColor: '#e8f2fc' },
  drawerLabel: { fontSize: 16, color: '#444' },
  activeDrawerLabel: { color: '#135ba1', fontWeight: '600' },
});
