// 云函数: 统计分析
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data } = event;
  const { OPENID } = cloud.getWXContext();

  switch (action) {
    case 'feeding':   return await feedingStats(OPENID, data);
    case 'weight':    return await weightRecords(OPENID, data);
    case 'health':    return await healthRecords(OPENID, data);
    case 'overview':  return await overview(OPENID, data);
    default:          return { code: -1, msg: '未知操作' };
  }
};

// 喂食统计
async function feedingStats(openid, data) {
  const { family_id, days = 7 } = data || {};

  try {
    // 计算起始日期
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const query = {
      fed_at: _.gte(startDate.toISOString()),
    };
    if (family_id) query.family_id = family_id;
    else query._openid = openid;

    const res = await db.collection('feeding_records')
      .where(query)
      .orderBy('fed_at', 'asc')
      .get();

    // 按日期分组聚合
    const dailyMap = {};
    const petMap = {};
    const foodMap = {};

    res.data.forEach(r => {
      // 每日统计
      const day = r.fed_at.split('T')[0];
      if (!dailyMap[day]) dailyMap[day] = { date: day, count: 0, total_amount: 0 };
      dailyMap[day].count++;
      dailyMap[day].total_amount += r.amount;

      // 宠物统计
      const petKey = r.pet_name || r.pet_id;
      if (!petMap[petKey]) petMap[petKey] = { name: petKey, count: 0 };
      petMap[petKey].count++;

      // 食物消耗
      if (r.food_name) {
        if (!foodMap[r.food_name]) foodMap[r.food_name] = { name: r.food_name, total: 0 };
        foodMap[r.food_name].total += r.amount;
      }
    });

    return {
      code: 0,
      data: {
        total_count: res.data.length,
        daily: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
        by_pet: Object.values(petMap).sort((a, b) => b.count - a.count),
        by_food: Object.values(foodMap).sort((a, b) => b.total - a.total),
      }
    };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 体重记录 - CRUD
async function weightRecords(openid, data) {
  const { action: subAction, pet_id, record_id } = data || {};

  try {
    switch (subAction) {
      case 'list': {
        const query = { pet_id };
        const res = await db.collection('weight_records')
          .where(query)
          .orderBy('recorded_at', 'asc')
          .get();
        return { code: 0, data: res.data };
      }
      case 'add': {
        const { weight, recorded_at, notes } = data;
        const now = new Date().toISOString();
        await db.collection('weight_records').add({
          data: { _openid: openid, pet_id, weight, recorded_at: recorded_at || now, notes: notes || '', created_at: now }
        });
        // 同步更新宠物最新体重
        await db.collection('pets').doc(pet_id).update({ data: { weight: Number(weight), updated_at: now } });
        return { code: 0, msg: '记录成功' };
      }
      case 'delete': {
        await db.collection('weight_records').doc(record_id).remove();
        return { code: 0, msg: '删除成功' };
      }
      default: return { code: -1, msg: '未知操作' };
    }
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 健康记录 - CRUD
async function healthRecords(openid, data) {
  const { action: subAction, pet_id, record_id } = data || {};

  try {
    switch (subAction) {
      case 'list': {
        const query = { pet_id };
        const res = await db.collection('health_records')
          .where(query)
          .orderBy('recorded_at', 'desc')
          .get();
        return { code: 0, data: res.data };
      }
      case 'add': {
        const { type, title, description, recorded_at, next_date, notes, family_id, images } = data;
        const now = new Date().toISOString();
        await db.collection('health_records').add({
          data: {
            _openid: openid, family_id: family_id || '', pet_id,
            type, title, description: description || '', recorded_at: recorded_at || now,
            next_date: next_date || '', notes: notes || '', images: images || [],
            created_at: now,
          }
        });
        return { code: 0, msg: '记录成功' };
      }
      case 'delete': {
        await db.collection('health_records').doc(record_id).remove();
        return { code: 0, msg: '删除成功' };
      }
      default: return { code: -1, msg: '未知操作' };
    }
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 综合概览
async function overview(openid, data) {
  const { family_id } = data || {};
  try {
    const petQuery = { is_active: true };
    if (family_id) petQuery.family_id = family_id;
    else petQuery._openid = openid;

    const pets = await db.collection('pets').where(petQuery).get();

    return { code: 0, data: { pet_count: pets.data.length } };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}
