/**
 * 工具函数
 */

/**
 * 格式化日期
 * @param {Date|string} date
 * @param {string} format - 'datetime' | 'date' | 'time' | 'short'
 */
const formatDate = (date, format = 'datetime') => {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');

  switch (format) {
    case 'date': return `${year}-${month}-${day}`;
    case 'time': return `${hour}:${minute}`;
    case 'short': return `${month}-${day} ${hour}:${minute}`;
    default: return `${year}-${month}-${day} ${hour}:${minute}`;
  }
};

/**
 * 相对时间 (刚刚, 5分钟前, 2小时前...)
 */
const relativeTime = (date) => {
  const now = Date.now();
  const diff = now - new Date(date).getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)}分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)}小时前`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}天前`;
  return formatDate(date, 'date');
};

/**
 * 调用云函数
 * @param {string} name
 * @param {object} data
 */
const callCloud = (name, data = {}) => {
  return wx.cloud.callFunction({ name, data }).then(res => res.result);
};

/**
 * 显示提示
 */
const showToast = (title, icon = 'none') => {
  wx.showToast({ title, icon, duration: 2000 });
};

/**
 * 显示加载
 */
const showLoading = (title = '加载中') => {
  wx.showLoading({ title, mask: true });
};
const hideLoading = () => wx.hideLoading();

/**
 * 确认弹窗
 */
const showConfirm = (content, title = '提示') => {
  return new Promise((resolve) => {
    wx.showModal({ title, content, success: res => resolve(res.confirm) });
  });
};

module.exports = {
  formatDate,
  relativeTime,
  callCloud,
  showToast,
  showLoading,
  hideLoading,
  showConfirm,
};
