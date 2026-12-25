import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDb } from './src/db';
import ProductsScreen from './src/ProductsScreen';

initDb();

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
        <ProductsScreen />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
