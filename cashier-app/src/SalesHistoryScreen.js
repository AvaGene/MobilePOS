import { useState } from 'react';
import { Alert, FlatList, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ActionButton from './components/ActionButton';
import { colors } from './theme';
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

  const removeSale = () =>
    Alert.alert('Delete sale?', `Sale #${selectedSale.id} will be permanently deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            deleteSale(selectedSale.id);
          } catch (error) {
            console.error('[sales] delete failed:', error);
            Alert.alert('Not deleted', 'The sale could not be deleted. Please try again.');
            return;
          }
          setSelectedSale(null);
          setItems([]);
          setSales((current) => current.filter((sale) => sale.id !== selectedSale.id));
          try {
            setSales(getSales());
          } catch (error) {
            console.error('[sales] refresh failed after delete:', error);
            Alert.alert('Sale deleted', 'The sale was deleted, but history could not be refreshed.');
          }
        },
      },
    ]);

  const changeRetention = (next) => {
    if (next === retention) return;
    const shortening = retentionDuration(next) < retentionDuration(retention);
    const apply = () => {
      try {
        setSalesRetentionDays(next);
      } catch (error) {
        console.error('[sales] retention update failed:', error);
        Alert.alert('Not updated', 'The sales retention limit could not be changed.');
        return;
      }
      setRetention(next);
      if (shortening) {
        try {
          pruneExpiredSales();
        } catch (error) {
          console.error('[sales] immediate cleanup failed:', error);
          Alert.alert(
            'Retention saved',
            'Older sales could not be removed now. Cleanup will retry the next time the app opens.'
          );
        }
      }
      try {
        setSales(getSales());
      } catch (error) {
        console.error('[sales] history refresh failed:', error);
        Alert.alert('Retention saved', 'The sales history could not be refreshed.');
      }
    };

    if (shortening) {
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
          <Ionicons name="arrow-back" size={21} color={colors.main} />
          <Text style={s.backText}>Sales history</Text>
        </Pressable>
        <View>
          <Text style={s.heading}>Sale #{selectedSale.id}</Text>
          <Text style={s.subtitle}>{formatDate(selectedSale.date)} · {formatTime(selectedSale.date)}</Text>
        </View>
        <FlatList
          style={s.detailList}
          contentContainerStyle={items.length ? s.detailItems : s.emptyList}
          data={items}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={
            <View style={s.emptyState}>
              <View style={s.emptyIcon}>
                <Ionicons name="receipt-outline" size={31} color={colors.main} />
              </View>
              <Text style={s.emptyTitle}>No items in this sale</Text>
              <Text style={s.emptyText}>The sale record is still available.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.itemCard}>
              <View style={s.itemIcon}>
                <Ionicons name="cube-outline" size={19} color={colors.main} />
              </View>
              <View style={s.itemInfo}>
                <Text style={s.itemName}>{item.name}</Text>
                <Text style={s.muted}>{item.quantity} × {peso(item.price)}</Text>
              </View>
              <Text style={s.amount}>{peso(item.price * item.quantity)}</Text>
            </View>
          )}
          ListFooterComponent={
            <View style={s.summaryCard}>
              <View style={s.summaryLine}>
                <Text style={s.summaryLabel}>Total</Text>
                <Text style={s.summaryTotal}>{peso(selectedSale.total)}</Text>
              </View>
              <View style={s.summaryLine}>
                <Text style={s.muted}>Cash received</Text>
                <Text style={s.summaryValue}>{peso(selectedSale.cash)}</Text>
              </View>
              <View style={s.summaryLine}>
                <Text style={s.muted}>Change</Text>
                <Text style={s.summaryValue}>{peso(selectedSale.change_due)}</Text>
              </View>
            </View>
          }
        />
        <ActionButton title="Delete sale" variant="danger" iconName="trash-outline" onPress={removeSale} />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <View>
        <Text style={s.heading}>Sales history</Text>
        <Text style={s.subtitle}>A clear view of every day's sales.</Text>
      </View>
      <View style={s.retentionCard}>
        <View style={s.retentionTitleRow}>
          <View style={s.retentionIcon}>
            <Ionicons name="time-outline" size={20} color={colors.main} />
          </View>
          <Text style={s.retentionLabel}>Keep sales for</Text>
        </View>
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
        contentContainerStyle={sales.length ? s.salesContent : s.emptyList}
        sections={sections}
        keyExtractor={(sale) => String(sale.id)}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <View style={s.emptyIcon}>
              <Ionicons name="receipt-outline" size={32} color={colors.main} />
            </View>
            <Text style={s.emptyTitle}>No sales yet</Text>
            <Text style={s.emptyText}>Completed sales will appear here.</Text>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={s.dayHeader}>
            <Text style={s.dayTitle}>{section.title}</Text>
            <View style={s.dayTotalBadge}>
              <Text style={s.dayTotal}>Daily total · {peso(section.total)}</Text>
            </View>
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable style={s.saleCard} onPress={() => openSale(item)}>
            <View style={s.saleIcon}>
              <Ionicons name="receipt-outline" size={20} color={colors.main} />
            </View>
            <View style={s.itemInfo}>
              <Text style={s.itemName}>Sale #{item.id}</Text>
              <Text style={s.muted}>{formatTime(item.date)}</Text>
            </View>
            <Text style={s.amount}>{peso(item.total)}</Text>
            <Ionicons name="chevron-forward" size={19} color={colors.muted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, gap: 13, padding: 16, backgroundColor: colors.background },
  heading: { color: colors.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 },
  retentionCard: { gap: 12, padding: 14, borderRadius: 18, backgroundColor: colors.card },
  retentionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  retentionIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: colors.mainTint },
  retentionLabel: { color: colors.text, fontSize: 15, fontWeight: '700' },
  retentionOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  retentionOption: { borderWidth: 1, borderColor: colors.border, borderRadius: 13, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: colors.card },
  activeRetentionOption: { borderColor: colors.accent, backgroundColor: colors.accent },
  retentionText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  activeRetentionText: { color: colors.text, fontWeight: '800' },
  salesList: { flex: 1 },
  salesContent: { gap: 8, paddingBottom: 18 },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 7, paddingBottom: 4 },
  dayTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  dayTotalBadge: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: colors.mainTint },
  dayTotal: { color: colors.main, fontSize: 12, fontWeight: '700' },
  saleCard: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 15, backgroundColor: colors.card },
  saleIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.mainTint },
  itemCard: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 15, backgroundColor: colors.card },
  itemIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.mainTint },
  itemInfo: { flex: 1 },
  itemName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  amount: { color: colors.main, fontSize: 15, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13, marginTop: 3 },
  detailList: { flex: 1 },
  detailItems: { gap: 9, paddingBottom: 8 },
  summaryCard: { gap: 10, marginTop: 5, padding: 15, borderRadius: 16, backgroundColor: colors.card },
  summaryLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryLabel: { color: colors.text, fontSize: 15, fontWeight: '700' },
  summaryTotal: { color: colors.main, fontSize: 20, fontWeight: '800' },
  summaryValue: { color: colors.text, fontSize: 14, fontWeight: '600' },
  backButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 7 },
  backText: { color: colors.main, fontSize: 15, fontWeight: '700' },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  emptyState: { alignItems: 'center', padding: 24 },
  emptyIcon: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: colors.mainTint },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 14 },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 5 },
});
