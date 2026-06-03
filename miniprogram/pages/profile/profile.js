// pages/profile/profile.js
const app = getApp();

Page({
  data: {
    userInfo: {},
    familyName: '',
  },

  onShow() {
    this.setData({ userInfo: app.globalData.userInfo || {} });
    this.loadFamily();
  },

  async loadFamily() {
    const util = require('../../utils/util');
    const res = await util.callCloud('family', { action: 'my_family' });
    if (res.code === 0 && res.data.family) {
      this.setData({ familyName: res.data.family.name });
    }
  },

  navTo(e) {
    const page = e.currentTarget.dataset.page;
    const pageMap = {
      pets: '/pages/pets/pets',
      schedule: '/pages/schedule/schedule',
      food: '/pages/food/food',
      stats: '/pages/stats/stats',
      family: '/pages/family/family',
    };
    const url = pageMap[page];
    if (url) {
      wx.switchTab({ url: url.replace(/^\/pages\/(pets|feed|food|stats)/, '/pages/$1/$1') })
        .catch(() => wx.navigateTo({ url }));
    }
  },

  subscribeMsg() {
    wx.requestSubscribeMessage({
      tmplIds: [],  // 填入你的订阅消息模板ID
      success: () => wx.showToast({ title: '设置成功', icon: 'success' }),
    });
  },

  about() {
    wx.showModal({
      title: '关于',
      content: '宠物喂食管家 v1.0.0\n帮助你科学管理宠物饮食，记录每次喂食，追踪健康数据。\n家中每个人都能加入，一起照顾毛孩子！',
      showCancel: false,
    });
  },
});
