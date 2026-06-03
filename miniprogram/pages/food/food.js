// pages/food/food.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    foods: [],
    typeMap: { dry: '干粮', wet: '湿粮', snack: '零食', supplement: '补剂', other: '其他' },
    showStockDialog: false, stockAction: '', stockItem: {}, stockAmount: '',
    showFoodDialog: false, isFoodEdit: false, foodEditId: '',
    foodTypes: ['干粮', '湿粮', '零食', '补剂', '其他'],
    units: ['g', 'ml', '粒', '罐', '杯'],
    foodForm: { name: '', brand: '', typeIndex: 0, spec: '', package_weight: '', total: '', daily_serving: '', unitIndex: 0, notes: '' },
  },

  onShow() { this.loadFoods(); },

  async loadFoods() {
    const res = await util.callCloud('food', { action: 'list', data: { family_id: app.globalData.currentFamily } });
    if (res.code === 0) {
      this.setData({ foods: res.data || [] });
    }
  },

  calcPercent(item) {
    if (!item.total || item.total === 0) return 0;
    return Math.min(100, Math.round((item.stock || 0) / item.total * 100));
  },

  // 库存操作
  quickConsume(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({ showStockDialog: true, stockAction: 'consume', stockItem: item, stockAmount: '' });
  },
  quickAdd(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({ showStockDialog: true, stockAction: 'add', stockItem: item, stockAmount: '' });
  },
  closeStockDialog() { this.setData({ showStockDialog: false }); },
  onStockAmount(e) { this.setData({ stockAmount: e.detail.value }); },

  async saveStock() {
    const { stockAction, stockItem, stockAmount } = this.data;
    const amount = Number(stockAmount);
    if (!amount || amount <= 0) { util.showToast('请输入有效数量'); return; }

    const newStock = stockAction === 'consume'
      ? Math.max(0, (stockItem.stock || 0) - amount)
      : (stockItem.stock || 0) + amount;

    const res = await util.callCloud('food', {
      action: stockAction === 'consume' ? 'consume' : 'add_stock',
      data: { food_id: stockItem._id, amount, new_stock: newStock, family_id: app.globalData.currentFamily }
    });

    if (res.code === 0) {
      util.showToast(stockAction === 'consume' ? '已记录消耗' : '已补充', 'success');
      this.setData({ showStockDialog: false });
      this.loadFoods();
    } else {
      util.showToast(res.msg);
    }
  },

  // 添加/编辑食物
  addFood() {
    this.setData({
      showFoodDialog: true, isFoodEdit: false, foodEditId: '',
      foodForm: { name: '', brand: '', typeIndex: 0, spec: '', package_weight: '', total: '', daily_serving: '', unitIndex: 0, notes: '' }
    });
  },
  editFood(e) {
    const item = e.currentTarget.dataset.item;
    const typeMap = { dry: 0, wet: 1, snack: 2, supplement: 3, other: 4 };
    this.setData({
      showFoodDialog: true, isFoodEdit: true, foodEditId: item._id,
      foodForm: {
        name: item.name || '', brand: item.brand || '',
        typeIndex: typeMap[item.type] || 0,
        spec: item.spec || '', package_weight: String(item.package_weight || ''),
        total: String(item.total || ''), daily_serving: String(item.daily_serving || ''),
        unitIndex: this.data.units.indexOf(item.unit) > -1 ? this.data.units.indexOf(item.unit) : 0,
        notes: item.notes || '',
      }
    });
  },
  closeFoodDialog() { this.setData({ showFoodDialog: false }); },
  onFoodField(e) { const f = e.currentTarget.dataset.field; this.setData({ [`foodForm.${f}`]: e.detail.value }); },
  onFoodType(e) { this.setData({ 'foodForm.typeIndex': Number(e.detail.value) }); },
  onFoodUnit(e) { this.setData({ 'foodForm.unitIndex': Number(e.detail.value) }); },

  async saveFood() {
    const { foodForm, foodTypes, units, isFoodEdit, foodEditId } = this.data;
    if (!foodForm.name) { util.showToast('请输入食物名称'); return; }

    const typeMap = { 0: 'dry', 1: 'wet', 2: 'snack', 3: 'supplement', 4: 'other' };
    const data = {
      name: foodForm.name, brand: foodForm.brand,
      type: typeMap[foodForm.typeIndex],
      spec: foodForm.spec,
      package_weight: Number(foodForm.package_weight) || 0,
      total: Number(foodForm.total) || 0,
      stock: isFoodEdit ? this.data.foods.find(f => f._id === foodEditId)?.stock || 0 : Number(foodForm.total) || 0,
      daily_serving: Number(foodForm.daily_serving) || 0,
      unit: units[foodForm.unitIndex],
      notes: foodForm.notes,
      family_id: app.globalData.currentFamily,
    };
    if (isFoodEdit) data.food_id = foodEditId;

    const action = isFoodEdit ? 'update' : 'create';
    const res = await util.callCloud('food', { action, data });
    if (res.code === 0) {
      util.showToast(isFoodEdit ? '已更新' : '已添加', 'success');
      this.setData({ showFoodDialog: false });
      this.loadFoods();
    } else {
      util.showToast(res.msg);
    }
  },

  async deleteFood(e) {
    const id = e.currentTarget.dataset.id;
    const confirm = await util.showConfirm('确定删除这个食物？');
    if (confirm) {
      await util.callCloud('food', { action: 'delete', data: { food_id: id } });
      util.showToast('已删除', 'success');
      this.loadFoods();
    }
  },
});
