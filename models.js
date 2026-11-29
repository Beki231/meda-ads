const mongoose = require('mongoose');

const Channel = mongoose.model('Channel', new mongoose.Schema({
  cid: { type: Number, unique: true, index: true },
  title: String,
  username: String,
  url: String,
  photo_url: String,
  recent_posts_html: String,
  recent_posts: mongoose.Schema.Types.Mixed,
  members: Number,
  avg_views: Number,
  er_percent: Number,
  price: Number,
  country: String,
  category: String,
  human_score: Number,
  income_score: Number,
  metrics_html: String,
  rank: Number,
  syncedAt: Date
}));

const Order = mongoose.model('Order', new mongoose.Schema({
  clickId: { type: String, index: true },
  gclid: String,
  channelCid: Number,
  checkoutId: String,
  status: { type: String, default: 'created' },
  amount: { type: Number, default: 0 },
  commission: { type: Number, default: 0 },
  deliveries: [String],
  events: [{ event: String, at: Date }],
  createdAt: { type: Date, default: Date.now }
}));

module.exports = { Channel, Order };
