// 云函数: 喂食记录管理
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data } = event;
  const { OPENID } = cloud.getWXContext();

  switch (action) {
    case 'list':      return await list(OPENID, data);
    case 'today':     return await today(OPENID, data);
    case 'create':    return await create(OPENID, data);
    case 'delete':    return await del(OPENID, data);
    default:          return { code: -1, msg: '未知操作' };
  }
};

// 喂食记录列表（分页）
async function list(openid, data) {
  const { pet_id, family_id, page = 1, page_size = 20, start_date, end_date } = data || {};

  try {
    const query = {};
    if (pet_id) query.pet_id = pet_id;
    if (family_id) query.family_id = family_id;
    else query._openid = openid;

    // 日期范围过滤
    if (start_date || end_date) {
      query.fed_at = {};
      if (start_date) query.fed_at = _.gte(start_date);
      if (end_date) query.fed_at = _.and(query.fed_at, _.lte(end_date));
    }

    const count = await db.collection('feeding_records').where(query).count();
    const res = await db.collection('feeding_records')
      .where(query)
      .orderBy('fed_at', 'desc')
      .skip((page - 1) * page_size)
      .limit(page_size)
      .get();

    return {
      code: 0,
      data: {
        list: res.data,
        total: count.total,
        page,
        page_size,
        has_more: page * page_size < count.total,
      }
    };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 今日喂食概况
async function today(openid, data) {
  const { family_id } = data || {};
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  try {
    // 获取今日喂食记录
    const query = {
      fed_at: _.gte(todayStart.toISOString()).and(_.lte(todayEnd.toISOString())),
    };
    if (family_id) query.family_id = family_id;
    else query._openid = openid;

    const records = await db.collection('feeding_records')
      .where(query)
      .orderBy('fed_at', 'desc')
      .get();

    // 获取活跃宠物
    const petQuery = { is_active: true };
    if (family_id) petQuery.family_id = family_id;
    else petQuery._openid = openid;

    const pets = await db.collection('pets').where(petQuery).get();

    // 获取今日计划
    const schedQuery = {
      is_active: true,
      days_of_week: _.in([new Date().getDay() || 7]), // 1-7
    };
    if (family_id) schedQuery.family_id = family_id;
    else schedQuery._openid = openid;

    const schedules = await db.collection('schedules').where(schedQuery).get();

    return {
      code: 0,
      data: {
        today_records: records.data,
        today_count: records.data.length,
        pets: pets.data,
        pet_count: pets.data.length,
        schedules: schedules.data,
        schedule_count: schedules.data.length,
      }
    };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 创建喂食记录
async function create(openid, data) {
  const { pet_id, pet_name, food_id, food_name, amount, unit, fed_at, type, notes, family_id } = data;
  if (!pet_id) return { code: -1, msg: '请选择宠物' };
  if (!amount) return { code: -1, msg: '请输入喂食量' };

  try {
    const now = new Date().toISOString();
    const record = {
      _openid: openid,
      family_id: family_id || '',
      pet_id,
      pet_name: pet_name || '',
      food_id: food_id || '',
      food_name: food_name || '',
      amount: Number(amount),
      unit: unit || 'g',
      fed_at: fed_at || now,
      type: type || 'manual',
      notes: notes || '',
      created_at: now,
    };

    const res = await db.collection('feeding_records').add({ data: record });

    // 如果有关联食物，自动扣减库存
    if (food_id) {
      await db.collection('food_logs').add({
        data: {
          _openid: openid,
          family_id: family_id || '',
          food_id,
          type: 'consume',
          amount: -Number(amount),
          unit: unit || 'g',
          related_feed_id: res._id,
          notes: `喂食 ${pet_name || '宠物'} 消耗`,
          created_at: now,
        }
      });

      // 更新食物库存
      await db.collection('foods').doc(food_id).update({
        data: {
          current_stock: _.inc(-Number(amount)),
          updated_at: now,
        }
      });
    }

    return { code: 0, data: { _id: res._id } };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 删除喂食记录
async function del(openid, data) {
  const { record_id } = data;
  try {
    // 先查记录，如果有关联food需恢复库存
    const record = await db.collection('feeding_records').doc(record_id).get();
    if (record.data.food_id && record.data.amount) {
      // 恢复库存
      await db.collection('foods').doc(record.data.food_id).update({
        data: { current_stock: _.inc(Number(record.data.amount)) }
      });
      // 删除关联的消耗日志
      await db.collection('food_logs')
        .where({ related_feed_id: record_id })
        .remove();
    }
    await db.collection('feeding_records').doc(record_id).remove();
    return { code: 0, msg: '删除成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}
