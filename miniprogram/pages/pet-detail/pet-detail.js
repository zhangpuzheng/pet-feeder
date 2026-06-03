// pages/pet-detail/pet-detail.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    petId: '',
    pet: {},
    isCreate: false,
    isEditing: false,

    // 表单
    speciesList: ['dog-狗', 'cat-猫', 'bird-鸟', 'rabbit-兔', 'hamster-仓鼠', 'fish-鱼', 'turtle-龟', 'other-其他'],
    speciesIndex: 0,
    genderList: ['未设置', '公', '母'],
    genderIndex: 0,
    form: {},

    // Tab
    activeTab: 'info',
    weightRecords: [],
    healthRecords: [],

    // 弹窗
    showWeightDialog: false,
    weightForm: { weight: '', notes: '' },
    showHealthDialog: false,
    healthForm: { typeIndex: 0, title: '', description: '', notes: '', next_date: '' },
    healthTypes: ['疫苗', '驱虫', '就诊', '用药', '洗澡', '美容', '其他'],
    typeMap: { 'vaccine': '疫苗', 'deworm': '驱虫', 'vet_visit': '就诊', 'medication': '用药', 'bath': '洗澡', 'grooming': '美容', 'other': '其他' },
  },

  onLoad(options) {
    if (options.mode === 'create') {
      this.setData({ isCreate: true, isEditing: true });
    } else if (options.id) {
      this.setData({ petId: options.id });
      this.loadPet();
    }
  },

  async loadPet() {
    const res = await util.callCloud('pets', { action: 'detail', data: { pet_id: this.data.petId } });
    if (res.code === 0) {
      const pet = res.data;
      pet._age = pet.birthday ? this.calcAge(pet.birthday) : '';
      this.setData({
        pet,
        form: { ...pet },
        speciesIndex: this.mapSpecies(pet.species),
        genderIndex: pet.gender === 'male' ? 1 : pet.gender === 'female' ? 2 : 0,
      });
      this.loadWeightRecords();
      this.loadHealthRecords();
    }
  },

  mapSpecies(species) {
    const map = { dog: 0, cat: 1, bird: 2, rabbit: 3, hamster: 4, fish: 5, turtle: 6 };
    return map[species] !== undefined ? map[species] : 7;
  },

  calcAge(birthday) {
    const bd = new Date(birthday);
    const now = new Date();
    const months = (now.getFullYear() - bd.getFullYear()) * 12 + (now.getMonth() - bd.getMonth());
    return months < 12 ? `${months}个月` : `${Math.floor(months / 12)}岁`;
  },

  async loadWeightRecords() {
    const res = await util.callCloud('stats', {
      action: 'weight', data: { action: 'list', pet_id: this.data.petId }
    });
    if (res.code === 0) {
      const records = (res.data || []).map(r => ({ ...r, _formatDate: util.formatDate(r.recorded_at, 'date') }));
      this.setData({ weightRecords: records });
    }
  },

  async loadHealthRecords() {
    const res = await util.callCloud('stats', {
      action: 'health', data: { action: 'list', pet_id: this.data.petId }
    });
    if (res.code === 0) {
      const records = (res.data || []).map(r => ({ ...r, _formatDate: util.formatDate(r.recorded_at, 'date') }));
      this.setData({ healthRecords: records });
    }
  },

  // 表单事件
  onFieldChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({ [`form.${field}`]: e.detail.value });
  },
  onSpeciesChange(e) { this.setData({ speciesIndex: Number(e.detail.value) }); },
  onGenderChange(e) { this.setData({ genderIndex: Number(e.detail.value) }); },
  onBirthdayChange(e) { this.setData({ 'form.birthday': e.detail.value }); },

  startEdit() { this.setData({ isEditing: true }); },
  cancelEdit() { this.setData({ isEditing: false }); },

  async uploadAvatar() {
    const res = await wx.chooseImage({ count: 1, sizeType: ['compressed'] });
    if (res.tempFilePaths.length > 0) {
      util.showLoading('上传中');
      const cloudPath = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
      const upload = await wx.cloud.uploadFile({ cloudPath, filePath: res.tempFilePaths[0] });
      this.setData({ 'form.avatar': upload.fileID });
      util.hideLoading();
    }
  },

  async savePet() {
    const { form, speciesList, speciesIndex, genderIndex, isCreate, petId } = this.data;
    if (!form.name) {
      util.showToast('请输入宠物名字'); return;
    }

    const species = speciesList[speciesIndex].split('-')[0];
    const gender = genderIndex === 1 ? 'male' : genderIndex === 2 ? 'female' : 'unknown';

    const data = {
      name: form.name,
      species,
      breed: form.breed || '',
      gender,
      birthday: form.birthday || '',
      weight: Number(form.weight) || 0,
      notes: form.notes || '',
      avatar: form.avatar || '',
      family_id: app.globalData.currentFamily,
    };

    util.showLoading('保存中');
    try {
      if (isCreate) {
        const res = await util.callCloud('pets', { action: 'create', data });
        if (res.code === 0) {
          util.showToast('创建成功', 'success');
          wx.navigateBack();
        } else {
          util.showToast(res.msg);
        }
      } else {
        const res = await util.callCloud('pets', { action: 'update', data: { pet_id: petId, ...data } });
        if (res.code === 0) {
          util.showToast('更新成功', 'success');
          this.setData({ isEditing: false, pet: { ...this.data.pet, ...data } });
          this.loadPet();
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      util.hideLoading();
    }
  },

  // Tab
  switchTab(e) { this.setData({ activeTab: e.currentTarget.dataset.tab }); },

  // 体重弹窗
  addWeight() { this.setData({ showWeightDialog: true, weightForm: { weight: '', notes: '' } }); },
  closeWeightDialog() { this.setData({ showWeightDialog: false }); },
  onWeightField(e) { const f = e.currentTarget.dataset.field; this.setData({ [`weightForm.${f}`]: e.detail.value }); },
  async saveWeight() {
    const { weight, notes } = this.data.weightForm;
    if (!weight) { util.showToast('请输入体重'); return; }
    const res = await util.callCloud('stats', {
      action: 'weight', data: { action: 'add', pet_id: this.data.petId, weight: Number(weight), notes }
    });
    if (res.code === 0) {
      util.showToast('记录成功', 'success');
      this.setData({ showWeightDialog: false, 'pet.weight': Number(weight) });
      this.loadWeightRecords();
    }
  },

  // 健康弹窗
  addHealth() { this.setData({ showHealthDialog: true }); },
  closeHealthDialog() { this.setData({ showHealthDialog: false }); },
  onHealthField(e) { const f = e.currentTarget.dataset.field; this.setData({ [`healthForm.${f}`]: e.detail.value }); },
  onHealthTypeChange(e) { this.setData({ 'healthForm.typeIndex': Number(e.detail.value) }); },
  onHealthNextDate(e) { this.setData({ 'healthForm.next_date': e.detail.value }); },
  async saveHealth() {
    const { healthForm, healthTypes } = this.data;
    if (!healthForm.title) { util.showToast('请输入标题'); return; }

    const typeMap = { 0: 'vaccine', 1: 'deworm', 2: 'vet_visit', 3: 'medication', 4: 'bath', 5: 'grooming', 6: 'other' };
    const res = await util.callCloud('stats', {
      action: 'health',
      data: {
        action: 'add',
        pet_id: this.data.petId,
        type: typeMap[healthForm.typeIndex],
        title: healthForm.title,
        description: healthForm.description,
        notes: healthForm.notes,
        next_date: healthForm.next_date,
        family_id: app.globalData.currentFamily,
      }
    });
    if (res.code === 0) {
      util.showToast('记录成功', 'success');
      this.setData({ showHealthDialog: false });
      this.loadHealthRecords();
    }
  },
});
