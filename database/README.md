# 宠物喂食管理小程序 - 云数据库设计

## 一、集合概览

| 集合名称 | 说明 | 权限 |
|---------|------|------|
| pets | 宠物信息 | 仅创建者/家庭组可读写 |
| feeding_records | 喂食记录 | 仅创建者/家庭组可读写 |
| schedules | 喂食计划 | 仅创建者/家庭组可读写 |
| foods | 食物品牌信息 | 仅创建者/家庭组可读写 |
| food_logs | 食物消耗/入库记录 | 仅创建者/家庭组可读写 |
| families | 家庭组 | 仅组内成员可读 |
| family_members | 家庭成员 | 仅组内成员可读 |
| weight_records | 体重记录 | 仅创建者/家庭组可读写 |
| health_records | 健康记录 | 仅创建者/家庭组可读写 |
| users | 用户信息 | 仅本人可读写 |

---

## 二、集合详细结构

### 1. pets - 宠物信息

```json
{
  "_id": "auto",
  "_openid": "创建者openid",
  "family_id": "所属家庭组ID",
  "name": "毛毛",
  "species": "dog",          // dog | cat | bird | rabbit | hamster | fish | turtle | other
  "breed": "金毛",
  "avatar": "cloud://xxx.jpg",
  "gender": "male",          // male | female | unknown
  "birthday": "2020-03-15",
  "weight": 12.5,            // kg
  "adopted_at": "2020-05-01",
  "notes": "怕打雷，喜欢去公园",
  "is_active": true,
  "created_at": "2025-06-03T10:00:00Z",
  "updated_at": "2025-06-03T10:00:00Z"
}
```

**索引**: family_id ASC, _openid ASC, is_active ASC

---

### 2. feeding_records - 喂食记录

```json
{
  "_id": "auto",
  "_openid": "喂食者openid",
  "family_id": "家庭组ID",
  "pet_id": "宠物ID",
  "pet_name": "毛毛（冗余）",
  "food_id": "食物ID",
  "food_name": "皇家狗粮（冗余）",
  "amount": 150,             // 克
  "unit": "g",               // g | ml | 粒 | 罐
  "fed_at": "2025-06-03T07:30:00Z",
  "type": "manual",          // manual | scheduled | auto
  "notes": "加了一点鱼油",
  "created_at": "2025-06-03T10:00:00Z"
}
```

**索引**: pet_id + fed_at 联合索引, family_id ASC, _openid ASC

---

### 3. schedules - 喂食计划

```json
{
  "_id": "auto",
  "_openid": "创建者openid",
  "family_id": "家庭组ID",
  "pet_id": "宠物ID",
  "pet_name": "毛毛（冗余）",
  "food_id": "食物ID",
  "food_name": "皇家狗粮（冗余）",
  "amount": 150,
  "unit": "g",
  "times": ["07:00", "12:00", "18:00"],
  "days_of_week": [1,2,3,4,5,6,7],   // 1=周一 7=周日
  "is_active": true,
  "remind_before": 10,      // 提前多少分钟提醒
  "notes": "",
  "created_at": "2025-06-03T10:00:00Z",
  "updated_at": "2025-06-03T10:00:00Z"
}
```

**索引**: pet_id ASC, family_id ASC, is_active ASC

---

### 4. foods - 食物信息

```json
{
  "_id": "auto",
  "_openid": "创建者openid",
  "family_id": "家庭组ID",
  "brand": "皇家",
  "name": "皇家小型犬成犬粮",
  "type": "dry",             // dry | wet | treats | supplement | raw | homemade
  "spec": "2kg/袋",
  "price": 158.00,           // 元
  "image": "cloud://xxx.jpg",
  "current_stock": 450,      // 当前库存 克
  "low_stock_alert": 200,    // 低于此值提醒补货
  "unit": "g",
  "notes": "",
  "is_active": true,
  "created_at": "2025-06-03T10:00:00Z",
  "updated_at": "2025-06-03T10:00:00Z"
}
```

**索引**: family_id ASC, is_active ASC

---

### 5. food_logs - 食物消耗/入库记录

```json
{
  "_id": "auto",
  "_openid": "操作者openid",
  "family_id": "家庭组ID",
  "food_id": "食物ID",
  "type": "consume",         // consume | restock
  "amount": -150,            // 正数=入库, 负数=消耗
  "unit": "g",
  "related_feed_id": "喂食记录ID（消耗时关联）",
  "stock_after": 300,        // 操作后库存
  "notes": "",
  "created_at": "2025-06-03T10:00:00Z"
}
```

**索引**: food_id + created_at 联合索引

---

### 6. families - 家庭组

```json
{
  "_id": "auto",
  "_openid": "创建者openid（组长）",
  "name": "我家",
  "invite_code": "abc123",   // 邀请码
  "member_count": 2,
  "created_at": "2025-06-03T10:00:00Z"
}
```

**索引**: invite_code UNIQUE

---

### 7. family_members - 家庭成员

```json
{
  "_id": "auto",
  "_openid": "用户openid",
  "family_id": "家庭组ID",
  "role": "admin",           // admin | member
  "nickname": "浦政",
  "avatar_url": "",
  "joined_at": "2025-06-03T10:00:00Z"
}
```

**索引**: family_id ASC, _openid + family_id UNIQUE

---

### 8. weight_records - 体重记录

```json
{
  "_id": "auto",
  "_openid": "记录者openid",
  "pet_id": "宠物ID",
  "weight": 12.8,            // kg
  "recorded_at": "2025-06-03T08:00:00Z",
  "notes": "",
  "created_at": "2025-06-03T10:00:00Z"
}
```

**索引**: pet_id + recorded_at 联合索引

---

### 9. health_records - 健康记录

```json
{
  "_id": "auto",
  "_openid": "记录者openid",
  "family_id": "家庭组ID",
  "pet_id": "宠物ID",
  "type": "vaccine",         // vaccine | deworm | vet_visit | medication | bath | grooming | other
  "title": "狂犬疫苗",
  "description": "年度狂犬疫苗接种",
  "recorded_at": "2025-06-03T08:00:00Z",
  "next_date": "2026-06-03", // 下次提醒日期
  "notes": "",
  "images": [],
  "created_at": "2025-06-03T10:00:00Z"
}
```

**索引**: pet_id + recorded_at 联合索引, next_date ASC

---

### 10. users - 用户信息

```json
{
  "_id": "auto",
  "_openid": "用户openid",
  "nickname": "浦政",
  "avatar_url": "",
  "phone": "",
  "current_family_id": "",
  "created_at": "2025-06-03T10:00:00Z"
}
```

**索引**: _openid UNIQUE

---

## 三、数据库权限配置（安全规则）

所有集合统一策略：**仅创建者和同一家庭组成员可读写**。在微信云开发控制台配置：

```json
// 示例: pets 集合权限
{
  "read": "doc._openid == auth.openid || doc.family_id == get('database.users.'+auth.openid).current_family_id",
  "write": "doc._openid == auth.openid"
}
```
