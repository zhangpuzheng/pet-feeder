// pages/index/index.js
const app = getApp();
const util = require('../../utils/util');

Page({
  data: {
    todayDate: '',
    todayCount: 0,
    petCount: 0,
    scheduleCount: 0,
    familyName: '',
    todayRecords: [],
    pets: [],
  },

  onShow() {
    this.setData({ todayDate: util.formatDate(new Date(), 'date') });
    this.loadData();
  },

  async loadData() {
    util.showLoading('加载中');
    const familyId = app.globalData.currentFamily;
    try {
      // 加载今日概况
      const todayRes = await util.callCloud('feeding', {
        action: 'today',
        data: { family_id: familyId }
      });
      if (todayRes.code === 0) {
        const records = (todayRes.data.today_records || []).map(r => ({
          ...r,
          _formatTime: util.formatDate(r.fed_at, 'time'),
        }));

        this.setData({
          todayCount: todayRes.data.today_count,
          petCount: todayRes.data.pet_count,
          scheduleCount: todayRes.data.schedule_count,
          todayRecords: records,
          pets: todayRes.data.pets || [],
        });
      }

      // 加载家庭信息
      if (familyId) {
        const famRes = await util.callCloud('family', {
          action: 'info',
          data: { family_id: familyId }
        });
        if (famRes.code === 0) {
          this.setData({ familyName: famRes.data.family.name });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      util.hideLoading();
    }
  },

  getPetEmoji(name) {
    const emojis = { '狗': '🐕', '猫': '🐱', '鸟': '🐦', '兔': '🐰', '鼠': '🐹', '鱼': '🐟', '龟': '🐢' };
    // 简单匹配
    for (const key in emojis) {
      if (name && name.includes(key)) return emojis[key];
    }
    return '🐾';
  },

  quickFeed() { wx.navigateTo({ url: '/pages/feed/feed' }); },
  goSchedule() { wx.navigateTo({ url: '/pages/schedule/schedule' }); },
  goFoods() { wx.navigateTo({ url: '/pages/food/food' }); },
  goAddPet() { wx.navigateTo({ url: '/pages/pet-detail/pet-detail?mode=create' }); },
  goPets() { wx.switchTab({ url: '/pages/pets/pets' }); },
  goAllRecords() { wx.navigateTo({ url: '/pages/feed/feed' }); },
  goFamily() { wx.navigateTo({ url: '/pages/family/family' }); },

  goPetDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/pet-detail/pet-detail?id=${id}` });
  },
});
