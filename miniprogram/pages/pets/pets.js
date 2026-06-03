// pages/pets/pets.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: { pets: [] },

  onShow() {
    this.loadPets();
  },

  async loadPets() {
    util.showLoading();
    try {
      const res = await util.callCloud('pets', {
        action: 'list',
        data: { family_id: app.globalData.currentFamily },
      });
      if (res.code === 0) {
        const pets = (res.data || []).map(p => ({
          ...p,
          _age: p.birthday ? this.calcAge(p.birthday) : '',
        }));
        this.setData({ pets });
      }
    } catch (e) {
      console.error(e);
    } finally {
      util.hideLoading();
    }
  },

  calcAge(birthday) {
    if (!birthday) return '';
    const bd = new Date(birthday);
    const now = new Date();
    const months = (now.getFullYear() - bd.getFullYear()) * 12 + (now.getMonth() - bd.getMonth());
    if (months < 12) return `${months}个月`;
    return `${Math.floor(months / 12)}岁${months % 12}个月`;
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/pet-detail/pet-detail?id=${id}` });
  },

  goAddPet() {
    wx.navigateTo({ url: '/pages/pet-detail/pet-detail?mode=create' });
  },
});
