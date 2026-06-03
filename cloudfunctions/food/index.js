// 云函数: 食物管理
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data } = event;
  const { OPENID } = cloud.getWXContext();

  switch (action) {
    case 'list':      return await list(OPENID, data);
    case 'create':    return await create(OPENID, data);
    case 'update':    return await update(OPENID, data);
    case 'delete':    return await del(OPENID, data);
    case 'restock':   return await restock(OPENID, data);
    case 'logs':      return await logs(OPENID, data);
    default:          return { code: -1, msg: '未知操作' };
  }
};

// 食物列表
async function list(openid, data) {
  const { family_id } = data || {};
  try {
    const query = { is_active: true };
    if (family_id) query.family_id = family_id;
    else query._openid = openid;

    const res = await db.collection('foods')
      .where(query)
      .orderBy('updated_at', 'desc')
      .get();

    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 创建食物
async function create(openid, data) {
  const { brand, name, type, spec, price, current_stock, low_stock_alert, unit, notes, family_id, image } = data;
  if (!name) return { code: -1, msg: '食物名称不能为空' };

  try {
    const now = new Date().toISOString();
    const res = await db.collection('foods').add({
      data: {
        _openid: openid,
        family_id: family_id || '',
        brand: brand || '',
        name,
        type: type || 'dry',
        spec: spec || '',
        price: Number(price) || 0,
        image: image || '',
        current_stock: Number(current_stock) || 0,
        low_stock_alert: Number(low_stock_alert) || 100,
        unit: unit || 'g',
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

// 更新食物
async function update(openid, data) {
  const { food_id, ...updateData } = data;
  if (!food_id) return { code: -1, msg: '缺少食物ID' };
  try {
    updateData.updated_at = new Date().toISOString();
    await db.collection('foods').doc(food_id).update({ data: updateData });
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 删除食物 (归档)
async function del(openid, data) {
  const { food_id } = data;
  try {
    await db.collection('foods').doc(food_id).update({
      data: { is_active: false, updated_at: new Date().toISOString() }
    });
    return { code: 0, msg: '已归档' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 入库
async function restock(openid, data) {
  const { food_id, amount, notes, family_id } = data;
  if (!food_id || !amount) return { code: -1, msg: '参数不完整' };

  try {
    const now = new Date().toISOString();
    // 更新库存
    await db.collection('foods').doc(food_id).update({
      data: {
        current_stock: _.inc(Number(amount)),
        updated_at: now,
      }
    });

    // 记录日志
    await db.collection('food_logs').add({
      data: {
        _openid: openid,
        family_id: family_id || '',
        food_id,
        type: 'restock',
        amount: Number(amount),
        notes: notes || '手动入库',
        created_at: now,
      }
    });

    return { code: 0, msg: '入库成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 库存日志
async function logs(openid, data) {
  const { food_id, page = 1, page_size = 30 } = data || {};
  try {
    const query = {};
    if (food_id) query.food_id = food_id;
    else query._openid = openid;

    const res = await db.collection('food_logs')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip((page - 1) * page_size)
      .limit(page_size)
      .get();

    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}
