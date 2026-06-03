// 云函数: 喂食计划
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data } = event;
  const { OPENID } = cloud.getWXContext();

  switch (action) {
    case 'list':    return await list(OPENID, data);
    case 'create':  return await create(OPENID, data);
    case 'update':  return await update(OPENID, data);
    case 'delete':  return await del(OPENID, data);
    case 'toggle':  return await toggle(OPENID, data);
    default:        return { code: -1, msg: '未知操作' };
  }
};

// 计划列表
async function list(openid, data) {
  const { pet_id, family_id } = data || {};
  try {
    const query = {};
    if (pet_id) query.pet_id = pet_id;
    if (family_id) query.family_id = family_id;
    else query._openid = openid;

    const res = await db.collection('schedules')
      .where(query)
      .orderBy('created_at', 'desc')
      .get();
    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 创建计划
async function create(openid, data) {
  const { pet_id, pet_name, food_id, food_name, amount, unit, times, days_of_week, remind_before, notes, family_id } = data;
  if (!pet_id) return { code: -1, msg: '请选择宠物' };
  if (!times || times.length === 0) return { code: -1, msg: '请设置喂食时间' };

  try {
    const now = new Date().toISOString();
    const res = await db.collection('schedules').add({
      data: {
        _openid: openid,
        family_id: family_id || '',
        pet_id,
        pet_name: pet_name || '',
        food_id: food_id || '',
        food_name: food_name || '',
        amount: Number(amount) || 0,
        unit: unit || 'g',
        times,
        days_of_week: days_of_week || [1, 2, 3, 4, 5, 6, 7],
        is_active: true,
        remind_before: remind_before || 10,
        notes: notes || '',
        created_at: now,
        updated_at: now,
      }
    });
    return { code: 0, data: { _id: res._id } };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 更新计划
async function update(openid, data) {
  const { schedule_id, ...updateData } = data;
  if (!schedule_id) return { code: -1, msg: '缺少计划ID' };
  try {
    updateData.updated_at = new Date().toISOString();
    await db.collection('schedules').doc(schedule_id).update({ data: updateData });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 删除计划
async function del(openid, data) {
  const { schedule_id } = data;
  try {
    await db.collection('schedules').doc(schedule_id).remove();
    return { code: 0, msg: '删除成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 开关计划
async function toggle(openid, data) {
  const { schedule_id, is_active } = data;
  try {
    await db.collection('schedules').doc(schedule_id).update({
      data: { is_active: !!is_active, updated_at: new Date().toISOString() }
    });
    return { code: 0, msg: is_active ? '已开启' : '已暂停' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}
