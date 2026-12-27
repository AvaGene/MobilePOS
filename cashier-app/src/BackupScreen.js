import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import ActionButton from './components/ActionButton';
import { colors } from './theme';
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
      <View>
        <Text style={s.heading}>Backup</Text>
        <Text style={s.subtitle}>Take your data with you, whenever you need it.</Text>
      </View>
      <View style={s.card}>
        <View style={s.cardHeading}>
          <View style={s.cardIcon}>
            <Ionicons name="share-outline" size={22} color={colors.main} />
          </View>
          <View style={s.cardCopy}>
            <Text style={s.cardTitle}>Export your data</Text>
            <Text style={s.description}>Create a CSV and share it with another app.</Text>
          </View>
        </View>
        <ActionButton title="Export products CSV" iconName="pricetag-outline" onPress={exportProducts} disabled={busy} />
        <ActionButton title="Export sales CSV" iconName="receipt-outline" variant="secondary" onPress={exportSales} disabled={busy} />
      </View>
      <View style={s.card}>
        <View style={s.cardHeading}>
          <View style={[s.cardIcon, s.importIcon]}>
            <Ionicons name="download-outline" size={22} color={colors.main} />
          </View>
          <View style={s.cardCopy}>
            <Text style={s.cardTitle}>Import products</Text>
            <Text style={s.description}>
              Choose a CSV with name and price columns. Products match by barcode, or by name when no barcode is provided.
            </Text>
          </View>
        </View>
        <ActionButton
          title="Choose products CSV"
          iconName="folder-open-outline"
          variant="accent"
          onPress={importProductsCsv}
          disabled={busy}
        />
      </View>
      {busy && (
        <View style={s.statusCard}>
          <Ionicons name="sync-outline" size={19} color={colors.main} />
          <Text style={s.status}>Working on your backup…</Text>
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { flexGrow: 1, gap: 15, padding: 16, backgroundColor: colors.background },
  heading: { color: colors.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 },
  card: { gap: 13, padding: 16, borderRadius: 19, backgroundColor: colors.card },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  cardIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.mainTint },
  importIcon: { backgroundColor: colors.accent },
  cardCopy: { flex: 1, gap: 4 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  description: { color: colors.muted, lineHeight: 20, fontSize: 13 },
  statusCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: colors.card },
  status: { color: colors.main, fontWeight: '600' },
});
