import { useState } from 'react';
import { Alert, Button, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { deleteProduct, saveProduct, searchProducts } from './db';

const peso = (c) => `₱${(c / 100).toFixed(2)}`;

export default function ProductsScreen({ newBarcode }) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState(() => searchProducts());
  const [form, setForm] = useState(
    newBarcode ? { name: '', price: '', barcode: newBarcode } : null
  ); // null = list view

  const refresh = (text = query) => setProducts(searchProducts(text));
  const set = (key) => (value) => setForm({ ...form, [key]: value });

  const save = () => {
    const name = form.name.trim();
    const price = Math.round(Number(form.price) * 100);
    if (!name || !form.price.trim() || !(price >= 0)) {
      return Alert.alert('Check the details', 'Enter a name and a valid price.');
    }
    try {
      saveProduct({ id: form.id, barcode: form.barcode.trim(), name, price });
    } catch {
      return Alert.alert('Not saved', 'Another product may already use this barcode.');
    }
    setForm(null);
    refresh();
  };

  const remove = () =>
    Alert.alert('Delete product?', form.name, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteProduct(form.id); setForm(null); refresh(); } },
    ]);

  if (form) {
    return (
      <View style={s.screen}>
        <TextInput style={s.input} placeholder="Name" value={form.name} onChangeText={set('name')} />
        <TextInput style={s.input} placeholder="Price" keyboardType="decimal-pad" value={form.price} onChangeText={set('price')} />
        <TextInput style={s.input} placeholder="Barcode (optional)" keyboardType="number-pad" value={form.barcode} onChangeText={set('barcode')} />
        <Button title="Save product" onPress={save} />
        {form.id && <Button title="Delete product" color="#b00020" onPress={remove} />}
        <Button title="Cancel" color="#666" onPress={() => setForm(null)} />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <TextInput style={s.input} placeholder="Search products" value={query}
        onChangeText={(t) => { setQuery(t); refresh(t); }} />
      <Button title="Add product" onPress={() => setForm({ name: '', price: '', barcode: '' })} />
      <FlatList
        data={products}
        keyExtractor={(p) => String(p.id)}
        ListEmptyComponent={<Text style={s.empty}>No products found.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.row} onPress={() => setForm({
            id: item.id, name: item.name, price: (item.price / 100).toFixed(2), barcode: item.barcode ?? '',
          })}>
            <Text style={s.name}>{item.name}</Text>
            <Text style={s.price}>{peso(item.price)}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 12 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16, color: '#000' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: '#ddd' },
  name: { flex: 1, fontSize: 16 },
  price: { fontSize: 16, fontWeight: '600' },
  empty: { textAlign: 'center', color: '#666', marginTop: 24 },
});