// app.js
App({
  onLaunch: function () {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: '你的云环境ID',
        traceUser: true,
      });
    }

    // 获取用户信息
    this.getUserOpenId();
  },

  globalData: {
    openid: '',
    currentFamily: null, // 当前家庭组
  },

  // 获取用户 openid
  getUserOpenId() {
    wx.cloud.callFunction({
      name: 'family',
      data: { action: 'getOpenId' },
    }).then(res => {
      this.globalData.openid = res.result.openid;
    }).catch(err => {
      console.error('获取 openid 失败:', err);
    });
  },
});
