import { useState } from 'react';
import { Button, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDb } from './src/db';
import CartScreen from './src/CartScreen';
import ProductsScreen from './src/ProductsScreen';

initDb();

export default function App() {
  const [tab, setTab] = useState('cart');
  const [cart, setCart] = useState([]);
  const [newBarcode, setNewBarcode] = useState(null);

  const open = (next, barcode = null) => {
    setNewBarcode(barcode);
    setTab(next);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
        {tab === 'cart' ? (
          <CartScreen cart={cart} setCart={setCart} onNewBarcode={(code) => open('products', code)} />
        ) : (
          <ProductsScreen newBarcode={newBarcode} />
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', padding: 8 }}>
          <Button title="Cart" color={tab === 'cart' ? undefined : '#888'} onPress={() => open('cart')} />
          <Button title="Products" color={tab === 'products' ? undefined : '#888'} onPress={() => open('products')} />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
