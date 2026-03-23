/**
 * 主程式入口
 * 處理 Web App 的 doGet 請求與 HTML 頁面路由
 */

/**
 * Web App 入口點 — 處理 GET 請求
 * @param {Object} e - 事件物件，包含 parameter
 * @returns {HtmlOutput}
 */
function doGet(e) {
  var page = (e && e.parameter && e.parameter.page) ? e.parameter.page : 'purchase';
  var taskId = (e && e.parameter && e.parameter.taskId) ? e.parameter.taskId : '';

  var template = HtmlService.createTemplateFromFile('index');
  template.page = page;
  template.taskId = taskId;

  return template.evaluate()
    .setTitle('BQ Grace Church 管理系統')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * 載入 HTML 片段（用於 <?!= include('filename') ?> 語法）
 * @param {string} filename - 檔案名稱（不含 .html）
 * @returns {string} HTML 內容
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * 載入模板 HTML 片段（支援模板變數）
 * @param {string} filename - 檔案名稱
 * @param {Object} data - 模板資料
 * @returns {string} HTML 內容
 */
function includeTemplate(filename, data) {
  var template = HtmlService.createTemplateFromFile(filename);
  if (data) {
    for (var key in data) {
      template[key] = data[key];
    }
  }
  return template.evaluate().getContent();
}
