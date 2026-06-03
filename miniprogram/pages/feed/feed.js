// pages/feed/feed.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    pets: [],
    petNames: ['请选择宠物'],
    petIndex: 0,
    foods: [],
    foodNames: ['不关联食物'],
    foodIndex: 0,
    amount: '',
    units: ['g', 'ml', '粒', '罐', '杯'],
    unitIndex: 0,
    feedTime: '',
    notes: '',

    records: [],
    page: 1,
    hasMore: false,
  },

  onShow() {
    this.loadPets();
    this.loadFoods();
    this.loadRecords();
  },

  async loadPets() {
    const res = await util.callCloud('pets', { action: 'list', data: { family_id: app.globalData.currentFamily } });
    if (res.code === 0) {
      const pets = res.data || [];
      this.setData({
        pets,
        petNames: pets.map(p => p.name),
      });
    }
  },

  async loadFoods() {
    const res = await util.callCloud('food', { action: 'list', data: { family_id: app.globalData.currentFamily } });
    if (res.code === 0) {
      const foods = res.data || [];
      this.setData({
        foods,
        foodNames: ['不关联食物', ...foods.map(f => `${f.brand ? f.brand + ' ' : ''}${f.name}`)],
      });
    }
  },

  async loadRecords() {
    const res = await util.callCloud('feeding', {
      action: 'list',
      data: { family_id: app.globalData.currentFamily, page: 1, page_size: 20 }
    });
    if (res.code === 0) {
      const records = (res.data.list || []).map(r => ({
        ...r,
        _formatDate: util.formatDate(r.fed_at, 'short'),
        _relativeTime: util.relativeTime(r.fed_at),
      }));
      this.setData({
        records,
        page: 1,
        hasMore: res.data.has_more,
      });
    }
  },

  async loadMore() {
    const page = this.data.page + 1;
    const res = await util.callCloud('feeding', {
      action: 'list',
      data: { family_id: app.globalData.currentFamily, page, page_size: 20 }
    });
    if (res.code === 0) {
      const records = (res.data.list || []).map(r => ({
        ...r,
        _formatDate: util.formatDate(r.fed_at, 'short'),
        _relativeTime: util.relativeTime(r.fed_at),
      }));
      this.setData({
        records: [...this.data.records, ...records],
        page,
        hasMore: res.data.has_more,
      });
    }
  },

  onPetChange(e) { this.setData({ petIndex: Number(e.detail.value) }); },
  onFoodChange(e) { this.setData({ foodIndex: Number(e.detail.value) }); },
  onAmountChange(e) { this.setData({ amount: e.detail.value }); },
  onUnitChange(e) { this.setData({ unitIndex: Number(e.detail.value) }); },
  onTimeChange(e) { this.setData({ feedTime: e.detail.value }); },
  onNotesChange(e) { this.setData({ notes: e.detail.value }); },

  async submitFeed() {
    const { pets, petIndex, foods, foodIndex, amount, units, unitIndex, feedTime, notes } = this.data;
    if (petIndex === 0 || !pets[petIndex - 1]) {
      util.showToast('请选择宠物'); return;
    }
    if (!amount) {
      util.showToast('请输入喂食量'); return;
    }

    const pet = pets[petIndex - 1];
    const food = foodIndex > 0 ? foods[foodIndex - 1] : null;

    const res = await util.callCloud('feeding', {
      action: 'create',
      data: {
        pet_id: pet._id,
        pet_name: pet.name,
        food_id: food ? food._id : '',
        food_name: food ? food.name : '',
        amount: Number(amount),
        unit: units[unitIndex],
        fed_at: feedTime || new Date().toISOString(),
        type: 'manual',
        notes,
        family_id: app.globalData.currentFamily,
      }
    });

    if (res.code === 0) {
      util.showToast('记录成功', 'success');
      this.setData({ amount: '', notes: '', foodIndex: 0, unitIndex: 0 });
      this.loadRecords();
    } else {
      util.showToast(res.msg);
    }
  },

  async deleteRecord(e) {
    const id = e.currentTarget.dataset.id;
    const confirm = await util.showConfirm('确定删除这条喂食记录？');
    if (confirm) {
      const res = await util.callCloud('feeding', { action: 'delete', data: { record_id: id } });
      if (res.code === 0) {
        util.showToast('已删除', 'success');
        this.loadRecords();
      }
    }
  },
});
