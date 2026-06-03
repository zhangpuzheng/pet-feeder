// pages/schedule/schedule.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    schedules: [],
    pets: [], petNames: [],
    foods: [], foodNames: ['不关联食物'],

    showDialog: false, isEdit: false, editId: '',
    units: ['g', 'ml', '粒', '罐', '杯'],
    timeOptions: ['06:00','07:00','08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00'],
    dayOptions: [{value:1,label:'一'},{value:2,label:'二'},{value:3,label:'三'},{value:4,label:'四'},{value:5,label:'五'},{value:6,label:'六'},{value:7,label:'日'}],
    remindOptions: ['不提醒','5分钟','10分钟','15分钟','30分钟'],
    form: {
      petIndex: 0, foodIndex: 0, amount: '', unitIndex: 0,
      times: [], days_of_week: [1,2,3,4,5,6,7], remind_before: 2,
    },
  },

  onShow() { this.loadAll(); },
  async loadAll() {
    const [petRes, foodRes, schedRes] = await Promise.all([
      util.callCloud('pets', { action: 'list', data: { family_id: app.globalData.currentFamily } }),
      util.callCloud('food', { action: 'list', data: { family_id: app.globalData.currentFamily } }),
      util.callCloud('schedule', { action: 'list', data: { family_id: app.globalData.currentFamily } }),
    ]);

    const pets = petRes.data || [];
    const foods = foodRes.data || [];
    const schedules = (schedRes.data || []).map(s => ({
      ...s,
      _timesStr: (s.times || []).join(', '),
      _daysStr: (s.days_of_week || []).map(d => ['','一','二','三','四','五','六','日'][d]).join('·'),
    }));

    this.setData({
      pets, petNames: pets.map(p => p.name),
      foods, foodNames: ['不关联食物', ...foods.map(f => `${f.brand||''} ${f.name}`)],
      schedules,
    });
  },

  addSchedule() {
    this.setData({
      showDialog: true, isEdit: false, editId: '',
      form: {
        petIndex: 0, foodIndex: 0, amount: '', unitIndex: 0,
        times: [], days_of_week: [1,2,3,4,5,6,7], remind_before: 2,
      }
    });
  },

  editSchedule(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({
      showDialog: true, isEdit: true, editId: item._id,
      form: {
        petIndex: this.data.pets.findIndex(p => p._id === item.pet_id) + 0 || 0,
        foodIndex: this.data.foods.findIndex(f => f._id === item.food_id) + 1 || 0,
        amount: String(item.amount || ''),
        unitIndex: this.data.units.indexOf(item.unit),
        times: item.times || [],
        days_of_week: item.days_of_week || [1,2,3,4,5,6,7],
        remind_before: this.data.remindOptions.indexOf(`${item.remind_before}分钟`),
      }
    });
  },

  closeDialog() { this.setData({ showDialog: false }); },
  onFormPet(e) { this.setData({ 'form.petIndex': Number(e.detail.value) }); },
  onFormFood(e) { this.setData({ 'form.foodIndex': Number(e.detail.value) }); },
  onFormUnit(e) { this.setData({ 'form.unitIndex': Number(e.detail.value) }); },
  onFormRemind(e) { this.setData({ 'form.remind_before': Number(e.detail.value) }); },
  onFormField(e) { const f = e.currentTarget.dataset.field; this.setData({ [`form.${f}`]: e.detail.value }); },

  toggleTime(e) {
    const t = e.currentTarget.dataset.time;
    const times = [...this.data.form.times];
    const idx = times.indexOf(t);
    idx > -1 ? times.splice(idx, 1) : times.push(t);
    times.sort();
    this.setData({ 'form.times': times });
  },

  toggleDay(e) {
    const d = e.currentTarget.dataset.day;
    const days = [...this.data.form.days_of_week];
    const idx = days.indexOf(d);
    idx > -1 ? days.splice(idx, 1) : days.push(d);
    days.sort();
    this.setData({ 'form.days_of_week': days });
  },

  async saveSchedule() {
    const { form, pets, foods, units, remindOptions, isEdit, editId } = this.data;
    if (form.petIndex < 0 || form.petIndex >= pets.length) { util.showToast('请选择宠物'); return; }
    if (form.times.length === 0) { util.showToast('请选择喂食时间'); return; }

    const pet = pets[form.petIndex];
    const food = form.foodIndex > 0 ? foods[form.foodIndex - 1] : null;
    const remindVal = parseInt(remindOptions[form.remind_before]) || 0;

    const data = {
      pet_id: pet._id, pet_name: pet.name,
      food_id: food ? food._id : '', food_name: food ? food.name : '',
      amount: Number(form.amount) || 0, unit: units[form.unitIndex],
      times: form.times, days_of_week: form.days_of_week,
      remind_before: remindVal,
      family_id: app.globalData.currentFamily,
    };

    if (isEdit) data.schedule_id = editId;

    const action = isEdit ? 'update' : 'create';
    const res = await util.callCloud('schedule', { action, data });
    if (res.code === 0) {
      util.showToast(isEdit ? '已更新' : '已创建', 'success');
      this.setData({ showDialog: false });
      this.loadAll();
    } else {
      util.showToast(res.msg);
    }
  },

  async toggleSchedule(e) {
    const { id, active } = e.currentTarget.dataset;
    await util.callCloud('schedule', { action: 'toggle', data: { schedule_id: id, is_active: !active } });
    this.loadAll();
  },

  async deleteSchedule(e) {
    const id = e.currentTarget.dataset.id;
    const confirm = await util.showConfirm('确定删除这个喂食计划？');
    if (confirm) {
      await util.callCloud('schedule', { action: 'delete', data: { schedule_id: id } });
      util.showToast('已删除', 'success');
      this.loadAll();
    }
  },
});
