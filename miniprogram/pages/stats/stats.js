// pages/stats/stats.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    pets: [], petNames: ['全部宠物'], petIndex: 0,
    periods: ['近7天', '近30天', '近90天'], periodIndex: 1,

    summary: { totalFeeds: 0, totalAmount: 0, avgPerDay: 0 },
    recentRecords: [],
    feedTrend: [],  // 按日期汇总的喂食量
    foodStats: [],  // 食物分布
    weightTrend: [],
  },

  onShow() { this.loadPets(); },

  async loadPets() {
    const res = await util.callCloud('pets', { action: 'list', data: { family_id: app.globalData.currentFamily } });
    if (res.code === 0) {
      const pets = res.data || [];
      this.setData({
        pets,
        petNames: ['全部宠物', ...pets.map(p => p.name)],
      });
      this.loadStats();
    }
  },

  onPetChange(e) { this.setData({ petIndex: Number(e.detail.value) }, () => this.loadStats()); },
  onPeriodChange(e) { this.setData({ periodIndex: Number(e.detail.value) }, () => this.loadStats()); },

  async loadStats() {
    const { petIndex, periodIndex, periods, pets } = this.data;
    const days = [7, 30, 90][periodIndex];
    const petId = petIndex > 0 ? pets[petIndex - 1]?._id : '';

    const res = await util.callCloud('stats', {
      action: 'summary',
      data: { family_id: app.globalData.currentFamily, pet_id: petId, days }
    });

    if (res.code === 0) {
      const data = res.data;
      this.setData({
        summary: {
          totalFeeds: data.total_feeds || 0,
          totalAmount: data.total_amount || 0,
          avgPerDay: (data.total_feeds / Math.max(1, days)).toFixed(1),
        },
        feedTrend: data.daily_trend || [],
        foodStats: data.food_stats || [],
        weightTrend: data.weight_trend || [],
        recentRecords: (data.recent || []).map(r => ({
          ...r, _formatDate: util.formatDate(r.fed_at, 'short'),
        })),
      });

      // 渲染图表
      this.$nextTick(() => {
        this.drawCharts();
      });
    }
  },

  drawCharts() {
    const { feedTrend, foodStats, weightTrend, petIndex } = this.data;

    // 喂食趋势折线图
    if (feedTrend.length > 0) {
      this.drawLineChart('feedChart', {
        labels: feedTrend.map(d => d._id),
        data: feedTrend.map(d => d.total_amount || d.count || 0),
        color: '#4CAF50',
        label: '喂食量(g)',
      });
    }

    // 食物偏好饼图
    if (foodStats.length > 0) {
      this.drawPieChart('foodChart', foodStats);
    }

    // 体重变化
    if (petIndex > 0 && weightTrend.length > 0) {
      this.drawLineChart('weightChart', {
        labels: weightTrend.map(d => d.recorded_at ? d.recorded_at.slice(0, 10) : ''),
        data: weightTrend.map(d => d.weight),
        color: '#FF9800',
        label: '体重(kg)',
      });
    }
  },

  drawLineChart(canvasId, { labels, data, color, label }) {
    const query = wx.createSelectorQuery();
    query.select(`#${canvasId}`).fields({ node: true, size: true }).exec((res) => {
      if (!res[0]) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      canvas.width = res[0].width * dpr;
      canvas.height = res[0].height * dpr;
      ctx.scale(dpr, dpr);

      const w = res[0].width, h = res[0].height;
      const padding = { top: 20, right: 16, bottom: 32, left: 40 };
      const chartW = w - padding.left - padding.right;
      const chartH = h - padding.top - padding.bottom;

      // Clear
      ctx.clearRect(0, 0, w, h);

      // Find max value
      const maxVal = Math.max(...data, 1);
      const stepX = chartW / Math.max(data.length - 1, 1);
      const stepY = chartH / maxVal;

      // Grid
      ctx.strokeStyle = '#F0F0F0';
      ctx.lineWidth = 0.5;
      for (let i = 0; i <= 4; i++) {
        const y = padding.top + (chartH / 4) * i;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(w - padding.right, y);
        ctx.stroke();
      }

      // Line
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      data.forEach((v, i) => {
        const x = padding.left + stepX * i;
        const y = padding.top + chartH - v * stepY;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Dots
      data.forEach((v, i) => {
        const x = padding.left + stepX * i;
        const y = padding.top + chartH - v * stepY;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  },

  drawPieChart(canvasId, foodStats) {
    const query = wx.createSelectorQuery();
    query.select(`#${canvasId}`).fields({ node: true, size: true }).exec((res) => {
      if (!res[0]) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      canvas.width = res[0].width * dpr;
      canvas.height = res[0].height * dpr;
      ctx.scale(dpr, dpr);

      const w = res[0].width, h = res[0].height;
      const cx = w / 2, cy = h / 2 + 10;
      const r = Math.min(w, h) / 2 - 40;

      const total = foodStats.reduce((s, f) => s + (f.count || 0), 0);
      const colors = ['#4CAF50', '#FF9800', '#2196F3', '#E91E63', '#9C27B0', '#00BCD4'];
      let angle = -Math.PI / 2;

      ctx.clearRect(0, 0, w, h);

      foodStats.forEach((f, i) => {
        const slice = ((f.count || 0) / total) * Math.PI * 2;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + slice);
        ctx.closePath();
        ctx.fill();

        // Label
        const mid = angle + slice / 2;
        const lx = cx + (r + 24) * Math.cos(mid);
        const ly = cy + (r + 24) * Math.sin(mid);
        ctx.fillStyle = '#333';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.name || '其他', lx, ly);

        angle += slice;
      });
    });
  },
});
