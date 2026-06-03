// 云函数: 家庭组管理
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { action, data } = event;
  const { OPENID } = cloud.getWXContext();

  switch (action) {
    case 'getOpenId':     return { openid: OPENID };
    case 'info':          return await familyInfo(OPENID, data);
    case 'create':        return await createFamily(OPENID, data);
    case 'join':          return await joinFamily(OPENID, data);
    case 'leave':         return await leaveFamily(OPENID, data);
    case 'members':       return await getMembers(OPENID, data);
    case 'updateProfile': return await updateProfile(OPENID, data);
    default:              return { code: -1, msg: '未知操作' };
  }
};

// 家庭组信息
async function familyInfo(openid, data) {
  const { family_id } = data || {};
  if (!family_id) return { code: -1, msg: '缺少家庭组ID' };

  try {
    const family = await db.collection('families').doc(family_id).get();
    const members = await db.collection('family_members')
      .where({ family_id })
      .get();

    return {
      code: 0,
      data: {
        family: family.data,
        members: members.data,
      }
    };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 创建家庭组
async function createFamily(openid, data) {
  const { name } = data;
  if (!name) return { code: -1, msg: '请输入家庭名称' };

  try {
    const inviteCode = generateInviteCode();

    const familyRes = await db.collection('families').add({
      data: {
        _openid: openid,
        name,
        invite_code: inviteCode,
        member_count: 1,
        created_at: new Date().toISOString(),
      }
    });

    // 创建者自动成为管理员
    await db.collection('family_members').add({
      data: {
        _openid: openid,
        family_id: familyRes._id,
        role: 'admin',
        joined_at: new Date().toISOString(),
      }
    });

    // 更新用户当前家庭组
    await db.collection('users').where({ _openid: openid }).update({
      data: { current_family_id: familyRes._id }
    });

    return {
      code: 0,
      data: {
        family_id: familyRes._id,
        invite_code: inviteCode,
      }
    };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 加入家庭组
async function joinFamily(openid, data) {
  const { invite_code } = data;
  if (!invite_code) return { code: -1, msg: '请输入邀请码' };

  try {
    const family = await db.collection('families')
      .where({ invite_code })
      .get();

    if (family.data.length === 0) {
      return { code: -1, msg: '邀请码无效' };
    }

    const f = family.data[0];

    // 检查是否已在组内
    const existing = await db.collection('family_members')
      .where({ family_id: f._id, _openid: openid })
      .get();

    if (existing.data.length > 0) {
      return { code: -1, msg: '你已在该家庭组中' };
    }

    // 加入
    await db.collection('family_members').add({
      data: {
        _openid: openid,
        family_id: f._id,
        role: 'member',
        joined_at: new Date().toISOString(),
      }
    });

    // 更新人数
    await db.collection('families').doc(f._id).update({
      data: { member_count: _.inc(1) }
    });

    // 更新用户当前家庭组
    await db.collection('users').where({ _openid: openid }).update({
      data: { current_family_id: f._id }
    });

    return { code: 0, data: { family_id: f._id, family_name: f.name } };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 离开家庭组
async function leaveFamily(openid, data) {
  const { family_id } = data;

  try {
    // 不能把用户从别的组移除，只允许退自己
    await db.collection('family_members')
      .where({ family_id, _openid: openid })
      .remove();

    await db.collection('families').doc(family_id).update({
      data: { member_count: _.inc(-1) }
    });

    return { code: 0, msg: '已退出家庭组' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 获取成员列表
async function getMembers(openid, data) {
  const { family_id } = data;
  try {
    const res = await db.collection('family_members')
      .where({ family_id })
      .get();
    return { code: 0, data: res.data };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 更新用户资料
async function updateProfile(openid, data) {
  const { nickname, avatar_url } = data;
  try {
    const users = await db.collection('users').where({ _openid: openid }).get();
    if (users.data.length === 0) {
      await db.collection('users').add({
        data: { _openid: openid, nickname: nickname || '', avatar_url: avatar_url || '', current_family_id: '', created_at: new Date().toISOString() }
      });
    } else {
      await db.collection('users').where({ _openid: openid }).update({
        data: { nickname: nickname || '', avatar_url: avatar_url || '' }
      });
    }
    return { code: 0, msg: '更新成功' };
  } catch (e) {
    return { code: -1, msg: e.message };
  }
}

// 生成6位邀请码
function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
