// 云函数: 喂食提醒消息推送
// 配合云定时触发器，每15分钟执行一次
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const todayDayOfWeek = now.getDay() || 7; // 1-7, 周日=7

  try {
    // 查询所有活跃的喂食计划
    const schedules = await db.collection('schedules')
      .where({
        is_active: true,
        days_of_week: _.in([todayDayOfWeek]),
      })
      .get();

    const toNotify = [];

    for (const plan of schedules.data) {
      // 检查当前时间是否匹配     plan.times里保存的是 ["07:00", "12:00", "18:00"]
      const remindMargin = (plan.remind_before || 10); // 提前分钟数

      for (const t of plan.times) {
        // 计算提醒时间（提前 remindMargin 分钟）
        const [th, tm] = t.split(':').map(Number);
        const remindTime = new Date();
        remindTime.setHours(th, tm, 0, 0);
        remindTime.setMinutes(remindTime.getMinutes() - remindMargin);

        const remindTimeStr = `${String(remindTime.getHours()).padStart(2, '0')}:${String(remindTime.getMinutes()).padStart(2, '0')}`;

        if (currentTime === remindTimeStr) {
          toNotify.push({
            openid: plan._openid,
            pet_name: plan.pet_name || '宠物',
            food_name: plan.food_name || '食物',
            amount: plan.amount,
            unit: plan.unit || 'g',
            feed_time: t,
            family_id: plan.family_id,
          });
        }
      }
    }

    // 发送订阅消息（需要用户先在小程序内订阅）
    // 微信云开发可使用 cloud.openapi.subscribeMessage.send
    // 这里先记录日志，实际发送需要模板ID和formId
    if (toNotify.length > 0) {
      console.log('待发送提醒:', JSON.stringify(toNotify));
      // 实际发送示例:
      // for (const item of toNotify) {
      //   await cloud.openapi.subscribeMessage.send({
      //     touser: item.openid,
      //     templateId: '你的模板ID',
      //     data: {
      //       thing1: { value: item.pet_name },
      //       thing2: { value: item.food_name },
      //       amount3: { value: `${item.amount}${item.unit}` },
      //       time4: { value: item.feed_time },
      //     }
      //   });
      // }
    }

    return {
      code: 0,
      notified: toNotify.length,
      targets: toNotify,
    };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
};
