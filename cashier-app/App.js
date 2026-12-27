import { useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors } from './src/theme';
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
            <Ionicons name="menu-outline" size={25} color={colors.white} />
          </Pressable>
          <Image
            source={require('./assets/splash-icon.png')}
            style={s.logo}
            resizeMode="contain"
          />
          <Text style={s.title}>Kwenta</Text>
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
                <Image
                  source={require('./assets/splash-icon.png')}
                  style={s.drawerLogo}
                  resizeMode="contain"
                />
                <Text style={s.drawerTitle}>Kwenta</Text>
              </View>
              <Pressable
                style={[s.drawerItem, tab === 'cart' && s.activeDrawerItem]}
                onPress={() => open('cart')}
              >
                <Ionicons name="cart-outline" size={23} color={tab === 'cart' ? colors.main : colors.muted} />
                <Text style={[s.drawerLabel, tab === 'cart' && s.activeDrawerLabel]}>Cart</Text>
              </Pressable>
              <Pressable
                style={[s.drawerItem, tab === 'products' && s.activeDrawerItem]}
                onPress={() => open('products')}
              >
                <Ionicons name="pricetag-outline" size={23} color={tab === 'products' ? colors.main : colors.muted} />
                <Text style={[s.drawerLabel, tab === 'products' && s.activeDrawerLabel]}>Products</Text>
              </Pressable>
              <Pressable
                style={[s.drawerItem, tab === 'sales' && s.activeDrawerItem]}
                onPress={() => open('sales')}
              >
                <Ionicons name="receipt-outline" size={23} color={tab === 'sales' ? colors.main : colors.muted} />
                <Text style={[s.drawerLabel, tab === 'sales' && s.activeDrawerLabel]}>Sales History</Text>
              </Pressable>
              <Pressable
                style={[s.drawerItem, tab === 'backup' && s.activeDrawerItem]}
                onPress={() => open('backup')}
              >
                <Ionicons name="cloud-download-outline" size={23} color={tab === 'backup' ? colors.main : colors.muted} />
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
  app: { flex: 1, backgroundColor: colors.background },
  header: { height: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, backgroundColor: colors.main },
  menuButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.mainGlass },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.mainTint,
    backgroundColor: colors.background,
  },
  title: { color: colors.white, fontSize: 23, fontWeight: '800', letterSpacing: 0.2 },
  content: { flex: 1 },
  drawerOverlay: { flex: 1, backgroundColor: colors.overlay },
  scrim: { ...StyleSheet.absoluteFillObject },
  drawer: { position: 'absolute', top: 0, bottom: 0, left: 0, paddingHorizontal: 16, paddingTop: 28, backgroundColor: colors.background, elevation: 16 },
  drawerBrand: { minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.main },
  drawerLogo: {
    width: 50,
    height: 50,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: colors.mainTint,
    backgroundColor: colors.background,
  },
  drawerTitle: { fontSize: 23, fontWeight: '800', color: colors.white },
  drawerItem: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 5, paddingHorizontal: 16, borderRadius: 14 },
  activeDrawerItem: { backgroundColor: colors.mainTint },
  drawerLabel: { fontSize: 16, color: colors.text, fontWeight: '500' },
  activeDrawerLabel: { color: colors.main, fontWeight: '700' },
});
