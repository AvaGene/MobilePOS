import { useState } from 'react';
import { Alert, Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import {
  getProductsForBackup,
  getSalesForBackup,
  importProducts,
} from './db';
import { parseProductsCsv, stringifyCsv } from './csv';

const pesos = (centavos) => (centavos / 100).toFixed(2);

const shareCsv = async (name, title, rows) => {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is not available on this device.');
  }
  const file = new File(Paths.cache, `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}.csv`);
  file.create();
  await file.write(stringifyCsv(rows));
  await Sharing.shareAsync(file.uri, { dialogTitle: title, mimeType: 'text/csv' });
};

export default function BackupScreen({ setCart }) {
  const [busy, setBusy] = useState(false);

  const exportProducts = async () => {
    setBusy(true);
    try {
      const products = getProductsForBackup();
      await shareCsv('products', 'Share products CSV', [
        ['barcode', 'name', 'price'],
        ...products.map((product) => [
          product.barcode ?? '',
          product.name,
          pesos(product.price),
        ]),
      ]);
    } catch (error) {
      console.error('[backup] product export failed:', error);
      Alert.alert(
        'Export failed',
        error instanceof Error ? error.message : 'The products CSV could not be shared.'
      );
    } finally {
      setBusy(false);
    }
  };

  const exportSales = async () => {
    setBusy(true);
    try {
      const sales = getSalesForBackup();
      await shareCsv('sales', 'Share sales CSV', [
        [
          'sale_id',
          'date',
          'total',
          'cash',
          'change_due',
          'product_id',
          'item_name',
          'item_price',
          'quantity',
          'line_total',
        ],
        ...sales.map((sale) => [
          sale.sale_id,
          new Date(sale.date).toISOString(),
          pesos(sale.total),
          pesos(sale.cash),
          pesos(sale.change_due),
          sale.product_id ?? '',
          sale.item_name ?? '',
          sale.item_price == null ? '' : pesos(sale.item_price),
          sale.quantity ?? '',
          sale.item_price == null ? '' : pesos(sale.item_price * sale.quantity),
        ]),
      ]);
    } catch (error) {
      console.error('[backup] sales export failed:', error);
      Alert.alert(
        'Export failed',
        error instanceof Error ? error.message : 'The sales CSV could not be shared.'
      );
    } finally {
      setBusy(false);
    }
  };

  const importProductsCsv = async () => {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const text = await new File(result.assets[0].uri).text();
      const { products, skipped } = parseProductsCsv(text);
      const { added, updated, updatedProducts } = importProducts(products);
      const updatesById = new Map(updatedProducts.map((product) => [product.id, product]));
      setCart((items) => items.map((item) => {
        const product = updatesById.get(item.id);
        return product ? { ...item, ...product } : item;
      }));
      Alert.alert(
        'Import complete',
        `Added: ${added}\nUpdated: ${updated}\nSkipped invalid rows: ${skipped}`
      );
    } catch (error) {
      console.error('[backup] product import failed:', error);
      Alert.alert(
        'Import failed',
        error instanceof Error ? error.message : 'The products CSV could not be imported.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.heading}>Backup</Text>
      <View style={s.card}>
        <Text style={s.cardTitle}>Export</Text>
        <Text style={s.description}>Create and share a CSV backup of your products or sales.</Text>
        <Button title="Export products CSV" onPress={exportProducts} disabled={busy} />
        <Button title="Export sales CSV" onPress={exportSales} disabled={busy} />
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Import products</Text>
        <Text style={s.description}>
          Choose a CSV with name and price columns. Existing products are matched by barcode,
          or by name when the row has no barcode.
        </Text>
        <Button title="Choose products CSV" onPress={importProductsCsv} disabled={busy} />
      </View>
      {busy && <Text style={s.status}>Working…</Text>}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, padding: 16, gap: 16 },
  heading: { color: '#222', fontSize: 22, fontWeight: '700' },
  card: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 14, gap: 10 },
  cardTitle: { color: '#333', fontSize: 17, fontWeight: '700' },
  description: { color: '#555', lineHeight: 20 },
  status: { color: '#666', textAlign: 'center' },
});
