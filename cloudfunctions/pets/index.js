// 云函数: 宠物管理
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data } = event;
  const { OPENID } = cloud.getWXContext();

  switch (action) {
    case 'list':    return await list(OPENID, data);
    case 'detail':  return await detail(OPENID, data);
    case 'create':  return await create(OPENID, data);
    case 'update':  return await update(OPENID, data);
    case 'delete':  return await del(OPENID, data);
    case 'archive': return await archive(OPENID, data);
    default:        return { code: -1, msg: '未知操作' };
  }
};

// 获取宠物列表
async function list(openid, data) {
  const { family_id, is_active = true } = data || {};
  try {
    const query = { is_active };
    if (family_id) query.family_id = family_id;
    else query._openid = openid;

    const res = await db.collection('pets')
      .where(query)
      .orderBy('created_at', 'desc')
      .get();
    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 获取宠物详情
async function detail(openid, data) {
  const { pet_id } = data;
  try {
    const res = await db.collection('pets').doc(pet_id).get();
    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 创建宠物
async function create(openid, data) {
  const { name, species, breed, gender, birthday, weight, notes, family_id, avatar } = data;
  if (!name) return { code: -1, msg: '宠物名字不能为空' };

  try {
    const now = new Date().toISOString();
    const res = await db.collection('pets').add({
      data: {
        _openid: openid,
        family_id: family_id || '',
        name,
        species: species || 'other',
        breed: breed || '',
        avatar: avatar || '',
        gender: gender || 'unknown',
        birthday: birthday || '',
        weight: weight || 0,
        notes: notes || '',
        is_active: true,
        created_at: now,
        updated_at: now,
      }
    });
    return { code: 0, data: { _id: res._id } };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 更新宠物
async function update(openid, data) {
  const { pet_id, ...updateData } = data;
  if (!pet_id) return { code: -1, msg: '缺少宠物ID' };

  try {
    updateData.updated_at = new Date().toISOString();
    await db.collection('pets').doc(pet_id).update({ data: updateData });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 删除宠物 (软删除)
async function del(openid, data) {
  const { pet_id } = data;
  try {
    await db.collection('pets').doc(pet_id).update({
      data: { is_active: false, updated_at: new Date().toISOString() }
    });
    return { code: 0, msg: '已归档' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 归档宠物
async function archive(openid, data) {
  return del(openid, data);
}
