// pages/family/family.js
const util = require('../../utils/util');
const app = getApp();

Page({
  data: {
    familyId: '', familyName: '', memberCount: 0, members: [],
    inviteCode: '',
    showJoinInput: false, joinCode: '',
  },

  onShow() { this.loadFamily(); },

  async loadFamily() {
    const res = await util.callCloud('family', { action: 'my_family' });
    if (res.code === 0 && res.data.family) {
      const f = res.data.family;
      app.globalData.currentFamily = f._id;
      this.setData({
        familyId: f._id, familyName: f.name,
        members: f.members || [], memberCount: f.member_count || 0,
      });
    } else {
      app.globalData.currentFamily = '';
      this.setData({ familyId: '', familyName: '', members: [], memberCount: 0 });
    }
  },

  async createFamily() {
    const res = await util.callCloud('family', {
      action: 'create',
      data: { name: '我的家庭' }
    });
    if (res.code === 0) {
      util.showToast('创建成功', 'success');
      this.loadFamily();
    } else {
      util.showToast(res.msg);
    }
  },

  async generateInvite() {
    util.showLoading();
    try {
      const res = await util.callCloud('family', {
        action: 'invite',
        data: { family_id: this.data.familyId }
      });
      if (res.code === 0) {
        this.setData({ inviteCode: res.data.code });
      } else {
        util.showToast(res.msg);
      }
    } catch (e) { console.error(e); }
    util.hideLoading();
  },

  copyCode() {
    wx.setClipboardData({
      data: this.data.inviteCode,
      success: () => util.showToast('已复制', 'success'),
    });
  },

  showJoinInput() { this.setData({ showJoinInput: !this.data.showJoinInput, joinCode: '' }); },
  onJoinCode(e) { this.setData({ joinCode: e.detail.value }); },

  async joinFamily() {
    const code = this.data.joinCode.trim();
    if (!code) { util.showToast('请输入邀请码'); return; }
    const res = await util.callCloud('family', { action: 'join', data: { invite_code: code } });
    if (res.code === 0) {
      util.showToast('加入成功', 'success');
      this.setData({ showJoinInput: false, joinCode: '' });
      this.loadFamily();
    } else {
      util.showToast(res.msg);
    }
  },

  async leaveFamily() {
    const confirm = await util.showConfirm('确定退出这个家庭组？');
    if (!confirm) return;
    const res = await util.callCloud('family', {
      action: 'leave',
      data: { family_id: this.data.familyId }
    });
    if (res.code === 0) {
      util.showToast('已退出', 'success');
      app.globalData.currentFamily = '';
      this.setData({ familyId: '', members: [], inviteCode: '' });
    } else {
      util.showToast(res.msg);
    }
  },
});
