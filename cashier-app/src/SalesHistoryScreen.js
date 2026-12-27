import { useState } from 'react';
import { Alert, Button, FlatList, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  deleteSale,
  getSaleItems,
  getSales,
  getSalesRetentionDays,
  pruneExpiredSales,
  setSalesRetentionDays,
} from './db';

const retentionOptions = [7, 30, 90, 'forever'];
const peso = (c) => `₱${(c / 100).toFixed(2)}`;
const retentionDuration = (days) => days === 'forever' ? Infinity : days;

const formatDate = (timestamp) =>
  new Date(timestamp).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

const formatTime = (timestamp) =>
  new Date(timestamp).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

const localDateKey = (timestamp) => {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export default function SalesHistoryScreen() {
  const [sales, setSales] = useState(() => getSales());
  const [retention, setRetention] = useState(() => getSalesRetentionDays());
  const [selectedSale, setSelectedSale] = useState(null);
  const [items, setItems] = useState([]);

  const sections = [];
  sales.forEach((sale) => {
    const key = localDateKey(sale.date);
    let section = sections[sections.length - 1];
    if (!section || section.key !== key) {
      section = { key, title: formatDate(sale.date), total: 0, data: [] };
      sections.push(section);
    }
    section.total += sale.total;
    section.data.push(sale);
  });

  const openSale = (sale) => {
    setItems(getSaleItems(sale.id));
    setSelectedSale(sale);
  };

  const removeSale = () => {
    Alert.alert('Delete sale?', `Sale #${selectedSale.id} will be permanently deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            deleteSale(selectedSale.id);
            setSelectedSale(null);
            setItems([]);
            setSales(getSales());
          } catch (error) {
            console.error('[sales] delete failed:', error);
            Alert.alert('Not deleted', 'The sale could not be deleted. Please try again.');
          }
        },
      },
    ]);
  };

  const changeRetention = (next) => {
    if (next === retention) return;
    const apply = () => {
      try {
        setSalesRetentionDays(next);
        if (retentionDuration(next) < retentionDuration(retention)) {
          pruneExpiredSales();
        }
        setRetention(next);
        setSales(getSales());
      } catch (error) {
        console.error('[sales] retention update failed:', error);
        Alert.alert('Not updated', 'The sales retention limit could not be changed.');
      }
    };

    if (retentionDuration(next) < retentionDuration(retention)) {
      Alert.alert(
        'Shorten sales history?',
        `Sales older than ${next} days will be permanently deleted.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', style: 'destructive', onPress: apply },
        ]
      );
    } else {
      apply();
    }
  };

  if (selectedSale) {
    return (
      <View style={s.screen}>
        <Pressable style={s.backButton} onPress={() => setSelectedSale(null)}>
          <Ionicons name="arrow-back" size={22} color="#135ba1" />
          <Text style={s.backText}>Sales history</Text>
        </Pressable>
        <Text style={s.heading}>Sale #{selectedSale.id}</Text>
        <Text style={s.subheading}>
          {formatDate(selectedSale.date)} at {formatTime(selectedSale.date)}
        </Text>
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={<Text style={s.empty}>No items in this sale.</Text>}
          renderItem={({ item }) => (
            <View style={s.itemRow}>
              <View style={s.itemInfo}>
                <Text style={s.itemName}>{item.name}</Text>
                <Text style={s.muted}>{item.quantity} × {peso(item.price)}</Text>
              </View>
              <Text style={s.amount}>{peso(item.price * item.quantity)}</Text>
            </View>
          )}
          ListFooterComponent={
            <View style={s.saleSummary}>
              <Text style={s.summaryLine}>Total: {peso(selectedSale.total)}</Text>
              <Text style={s.muted}>Cash: {peso(selectedSale.cash)}</Text>
              <Text style={s.muted}>Change: {peso(selectedSale.change_due)}</Text>
            </View>
          }
        />
        <Button title="Delete sale" color="#b00020" onPress={removeSale} />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <Text style={s.heading}>Sales History</Text>
      <View style={s.retention}>
        <Text style={s.retentionLabel}>Keep sales for:</Text>
        <View style={s.retentionOptions}>
          {retentionOptions.map((option) => {
            const label = option === 'forever' ? 'Forever' : `${option} days`;
            const active = retention === option;
            return (
              <Pressable
                key={String(option)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[s.retentionOption, active && s.activeRetentionOption]}
                onPress={() => changeRetention(option)}
              >
                <Text style={[s.retentionText, active && s.activeRetentionText]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <SectionList
        style={s.salesList}
        sections={sections}
        keyExtractor={(sale) => String(sale.id)}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={<Text style={s.empty}>No sales recorded.</Text>}
        renderSectionHeader={({ section }) => (
          <View style={s.dayHeader}>
            <Text style={s.dayTitle}>{section.title}</Text>
            <Text style={s.dayTotal}>Daily total: {peso(section.total)}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable style={s.saleRow} onPress={() => openSale(item)}>
            <View style={s.itemInfo}>
              <Text style={s.itemName}>Sale #{item.id}</Text>
              <Text style={s.muted}>{formatTime(item.date)}</Text>
            </View>
            <Text style={s.amount}>{peso(item.total)}</Text>
            <Ionicons name="chevron-forward" size={20} color="#777" />
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 10 },
  salesList: { flex: 1 },
  heading: { color: '#222', fontSize: 22, fontWeight: '700' },
  subheading: { color: '#666', marginBottom: 8 },
  retention: { padding: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, gap: 10 },
  retentionLabel: { color: '#333', fontSize: 16, fontWeight: '600' },
  retentionOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  retentionOption: { borderWidth: 1, borderColor: '#999', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  activeRetentionOption: { backgroundColor: '#e8f2fc', borderColor: '#135ba1' },
  retentionText: { color: '#444' },
  activeRetentionText: { color: '#135ba1', fontWeight: '600' },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingTop: 16, paddingBottom: 8 },
  dayTitle: { color: '#333', fontSize: 16, fontWeight: '700' },
  dayTotal: { color: '#135ba1', fontWeight: '600' },
  saleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#ddd' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#ddd' },
  itemInfo: { flex: 1 },
  itemName: { color: '#222', fontSize: 16 },
  amount: { color: '#222', fontSize: 16, fontWeight: '600' },
  muted: { color: '#666', fontSize: 13, marginTop: 3 },
  saleSummary: { alignItems: 'flex-end', gap: 4, paddingVertical: 16 },
  summaryLine: { color: '#222', fontSize: 18, fontWeight: '700' },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  backText: { color: '#135ba1', fontSize: 16, fontWeight: '600' },
  empty: { color: '#666', textAlign: 'center', marginTop: 24 },
});
