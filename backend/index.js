const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const restaurants = [
  {
    id: 'rest1',
    name: 'Maple Street Kitchen',
    category: 'American',
    rating: 4.8,
    estimatedTime: '30-40 min',
    description: 'Fresh burgers, salads, and house fries.',
    menu: [
      { id: 'item1', name: 'Classic Cheeseburger', price: 12.5, description: 'Beef patty, cheddar, lettuce, tomato, pickles.' },
      { id: 'item2', name: 'Avocado Chicken Salad', price: 11.0, description: 'Grilled chicken, avocado, mixed greens, balsamic.' },
      { id: 'item3', name: 'Sweet Potato Fries', price: 5.0, description: 'Crispy, seasoned sweet potato fries with garlic aioli.' }
    ]
  },
  {
    id: 'rest2',
    name: 'Spice Harbor',
    category: 'Asian Fusion',
    rating: 4.7,
    estimatedTime: '25-35 min',
    description: 'Bold flavors with noodles, bowls, and dumplings.',
    menu: [
      { id: 'item4', name: 'Kung Pao Chicken', price: 13.0, description: 'Stir-fried chicken, peanuts, peppers, spicy sauce.' },
      { id: 'item5', name: 'Veggie Pad Thai', price: 11.5, description: 'Rice noodles, tofu, bean sprouts, peanuts, lime.' },
      { id: 'item6', name: 'Pork Dumpling Plate', price: 9.5, description: 'Steamed dumplings with soy dipping sauce.' }
    ]
  },
  {
    id: 'rest3',
    name: 'La Taqueria',
    category: 'Mexican',
    rating: 4.9,
    estimatedTime: '20-30 min',
    description: 'Street tacos, bowls, and fresh salsas.',
    menu: [
      { id: 'item7', name: 'Carne Asada Tacos', price: 10.0, description: 'Three tacos with grilled steak, onions, cilantro.' },
      { id: 'item8', name: 'Chicken Burrito Bowl', price: 12.0, description: 'Rice, beans, chicken, cheese, pico de gallo.' },
      { id: 'item9', name: 'Churros', price: 6.0, description: 'Cinnamon sugar churros with chocolate dipping sauce.' }
    ]
  }
];

const orders = [];

app.get('/api/restaurants', (req, res) => {
  res.json(restaurants.map(({ id, name, category, rating, estimatedTime, description }) => ({
    id,
    name,
    category,
    rating,
    estimatedTime,
    description
  })));
});

app.get('/api/restaurants/:id', (req, res) => {
  const restaurant = restaurants.find((r) => r.id === req.params.id);
  if (!restaurant) {
    return res.status(404).json({ error: 'Restaurant not found' });
  }
  res.json(restaurant);
});

app.get('/api/restaurants/:id/menu', (req, res) => {
  const restaurant = restaurants.find((r) => r.id === req.params.id);
  if (!restaurant) {
    return res.status(404).json({ error: 'Restaurant not found' });
  }
  res.json(restaurant.menu);
});

app.post('/api/orders', (req, res) => {
  const { customerName, address, restaurantId, items } = req.body;
  if (!customerName || !address || !restaurantId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Missing order details' });
  }

  const restaurant = restaurants.find((r) => r.id === restaurantId);
  if (!restaurant) {
    return res.status(400).json({ error: 'Invalid restaurant' });
  }

  const menuItemIds = restaurant.menu.map((item) => item.id);
  const invalidItems = items.filter((item) => !menuItemIds.includes(item.id));
  if (invalidItems.length) {
    return res.status(400).json({ error: 'Some menu items are invalid' });
  }

  const total = items.reduce((sum, item) => {
    const menuItem = restaurant.menu.find((menuItem) => menuItem.id === item.id);
    return sum + menuItem.price * item.quantity;
  }, 0);

  const order = {
    id: `order_${Date.now()}`,
    restaurantId,
    customerName,
    address,
    items,
    total,
    status: 'received',
    createdAt: new Date().toISOString()
  };
  orders.push(order);

  res.status(201).json({ orderId: order.id, status: order.status, total });
});

app.get('/api/orders/:id', (req, res) => {
  const order = orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  res.json(order);
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`Backend API listening on http://localhost:${port}`);
});
