/**
 * PDF 產生服務
 * 使用 Google Docs 模板產生 PDF 檔案
 */

/**
 * 產生採購憑證 PDF
 * 對應原始：generateVoucherPDF()
 * @param {string} requirementId - 採購需求 ID
 * @returns {Object} { success, data: { url, filename } }
 */
function generateVoucherPdf(requirementId) {
  try {
    var profile = requireApproved();

    var sheet = getSheet(SHEET_NAMES.REQUIREMENTS);
    var rowIndex = findRowById(sheet, requirementId);
    if (rowIndex === -1) {
      throw new Error('找不到此採購需求');
    }

    var reqRow = sheet.getRange(rowIndex, 1, 1, REQ_HEADERS.length).getValues()[0];
    var req = rowToObject(REQ_HEADERS, reqRow);

    // 建立 Google Doc 作為 PDF 模板
    var doc = DocumentApp.create('採購憑證_' + req.text + '_' + nowISO().split('T')[0]);
    var body = doc.getBody();

    // 設定頁面格式
    body.setMarginTop(36);
    body.setMarginBottom(36);
    body.setMarginLeft(36);
    body.setMarginRight(36);

    // 標題
    var title = body.appendParagraph('採購憑證');
    title.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    title.setHeading(DocumentApp.ParagraphHeading.HEADING1);

    body.appendParagraph('');

    // 西元轉民國年
    var dateStr = req.purchaseDate || nowISO().split('T')[0];
    var dateParts = dateStr.split('-');
    var rocYear = parseInt(dateParts[0]) - 1911;
    var rocDate = '民國 ' + rocYear + ' 年 ' + parseInt(dateParts[1]) + ' 月 ' + parseInt(dateParts[2]) + ' 日';

    // 建立表格
    var table = body.appendTable();
    var fields = [
      ['品名', req.text || ''],
      ['規格/描述', req.description || '無'],
      ['會計科目', req.accountingCategory || '未分類'],
      ['購買金額', req.purchaseAmount ? 'NT$ ' + Number(req.purchaseAmount).toLocaleString() : ''],
      ['購買日期', rocDate],
      ['購買者', req.purchaserName || ''],
      ['申請者', req.requesterName || ''],
      ['報帳負責人', req.reimbursementerName || ''],
      ['備註', req.purchaseNotes || '無']
    ];

    for (var i = 0; i < fields.length; i++) {
      var row = table.appendTableRow();
      var cell1 = row.appendTableCell(fields[i][0]);
      cell1.setWidth(120);
      cell1.getChild(0).asParagraph().editAsText().setBold(true);
      row.appendTableCell(fields[i][1]);
    }

    // 移除第一行空白列（Google Docs 預設建立的）
    if (table.getNumRows() > fields.length) {
      table.removeRow(0);
    }

    body.appendParagraph('');

    // 簽名欄
    var sigTable = body.appendTable();
    var sigRow = sigTable.appendTableRow();
    sigRow.appendTableCell('經手人簽章：');
    sigRow.appendTableCell('核准人簽章：');
    if (sigTable.getNumRows() > 1) {
      sigTable.removeRow(0);
    }

    body.appendParagraph('');
    var footer = body.appendParagraph('列印日期：' + new Date().toLocaleDateString('zh-TW'));
    footer.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    footer.editAsText().setFontSize(8).setForegroundColor('#888888');

    doc.saveAndClose();

    // 轉換為 PDF
    var pdfBlob = doc.getAs('application/pdf');
    var filename = '採購憑證_' + req.text + '_' + dateStr + '.pdf';
    pdfBlob.setName(filename);

    // 儲存 PDF 到 Drive
    var pdfFile = DriveApp.createFile(pdfBlob);

    // 刪除暫時的 Google Doc
    DriveApp.getFileById(doc.getId()).setTrashed(true);

    // 設定為可透過連結查看
    pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return {
      success: true,
      data: {
        url: pdfFile.getUrl(),
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + pdfFile.getId(),
        filename: filename
      }
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * 產生奉獻報告 PDF
 * 對應原始：generateTithingReport()
 * @param {string} taskId - 奉獻任務 ID
 * @returns {Object}
 */
function generateTithingReportPdf(taskId) {
  try {
    requireRole([ROLES.FINANCE_STAFF, ROLES.TREASURER, ROLES.ADMIN]);

    // 取得任務資料
    var taskSheet = getSheet(SHEET_NAMES.TITHE_TASKS);
    var taskRow = findRowById(taskSheet, taskId);
    if (taskRow === -1) {
      throw new Error('找不到此奉獻任務');
    }
    var taskData = taskSheet.getRange(taskRow, 1, 1, TITHE_HEADERS.length).getValues()[0];
    var task = rowToObject(TITHE_HEADERS, taskData);

    // 取得奉獻記錄
    var dedications = findRowsByField(SHEET_NAMES.DEDICATIONS, DED_HEADERS, 'taskId', taskId);
    dedications.sort(function(a, b) {
      return (a.dedicationDate || '').localeCompare(b.dedicationDate || '');
    });

    // 建立 Google Doc
    var dateStr = (task.calculationTimestamp || nowISO()).split('T')[0];
    var doc = DocumentApp.create('奉獻報告_' + dateStr);
    var body = doc.getBody();

    body.setMarginTop(36);
    body.setMarginBottom(36);
    body.setMarginLeft(36);
    body.setMarginRight(36);

    // 標題
    var title = body.appendParagraph('奉獻計算報告');
    title.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    title.setHeading(DocumentApp.ParagraphHeading.HEADING1);

    body.appendParagraph('');

    // 任務資訊
    var infoTable = body.appendTable();
    var infoFields = [
      ['計算日期', dateStr],
      ['司庫', task.treasurerName || ''],
      ['財務同工', task.financeStaffName || ''],
      ['狀態', task.status === 'completed' ? '已完成' : '進行中']
    ];
    for (var i = 0; i < infoFields.length; i++) {
      var row = infoTable.appendTableRow();
      row.appendTableCell(infoFields[i][0]).getChild(0).asParagraph().editAsText().setBold(true);
      row.appendTableCell(infoFields[i][1]);
    }
    if (infoTable.getNumRows() > infoFields.length) {
      infoTable.removeRow(0);
    }

    body.appendParagraph('');

    // 奉獻明細表
    var detailTitle = body.appendParagraph('奉獻明細');
    detailTitle.setHeading(DocumentApp.ParagraphHeading.HEADING2);

    if (dedications.length > 0) {
      var detailTable = body.appendTable();
      // 標題列
      var headerRow = detailTable.appendTableRow();
      var detailHeaders = ['日期', '代號', '科目', '金額', '方式'];
      for (var h = 0; h < detailHeaders.length; h++) {
        headerRow.appendTableCell(detailHeaders[h]).getChild(0).asParagraph().editAsText().setBold(true);
      }

      for (var d = 0; d < dedications.length; d++) {
        var dedRow = detailTable.appendTableRow();
        dedRow.appendTableCell(dedications[d].dedicationDate || '');
        dedRow.appendTableCell(dedications[d].dedicatorId || '');
        dedRow.appendTableCell(dedications[d].dedicationCategory || '');
        dedRow.appendTableCell(dedications[d].amount ? 'NT$ ' + Number(dedications[d].amount).toLocaleString() : '');
        dedRow.appendTableCell(dedications[d].method === 'cash' ? '現金' : '支票');
      }

      if (detailTable.getNumRows() > dedications.length + 1) {
        detailTable.removeRow(0);
      }
    } else {
      body.appendParagraph('（無奉獻記錄）');
    }

    body.appendParagraph('');

    // 匯總統計
    if (task.summaryJson) {
      var summary;
      try {
        summary = typeof task.summaryJson === 'string' ? JSON.parse(task.summaryJson) : task.summaryJson;
      } catch (e) {
        summary = null;
      }

      if (summary) {
        var summaryTitle = body.appendParagraph('匯總統計');
        summaryTitle.setHeading(DocumentApp.ParagraphHeading.HEADING2);

        body.appendParagraph('總金額：NT$ ' + Number(summary.totalAmount || 0).toLocaleString());
        body.appendParagraph('');

        if (summary.byCategory) {
          var catTable = body.appendTable();
          var catHeaderRow = catTable.appendTableRow();
          catHeaderRow.appendTableCell('科目').getChild(0).asParagraph().editAsText().setBold(true);
          catHeaderRow.appendTableCell('金額').getChild(0).asParagraph().editAsText().setBold(true);

          for (var cat in summary.byCategory) {
            var catRow = catTable.appendTableRow();
            catRow.appendTableCell(cat);
            catRow.appendTableCell('NT$ ' + Number(summary.byCategory[cat]).toLocaleString());
          }

          if (catTable.getNumRows() > Object.keys(summary.byCategory).length + 1) {
            catTable.removeRow(0);
          }
        }
      }
    }

    // 現金/支票分離統計
    var cashTotal = 0;
    var chequeTotal = 0;
    for (var j = 0; j < dedications.length; j++) {
      var amt = Number(dedications[j].amount) || 0;
      if (dedications[j].method === 'cash') cashTotal += amt;
      else if (dedications[j].method === 'cheque') chequeTotal += amt;
    }

    body.appendParagraph('');
    var paymentTitle = body.appendParagraph('付款方式統計');
    paymentTitle.setHeading(DocumentApp.ParagraphHeading.HEADING2);
    body.appendParagraph('現金總計：NT$ ' + cashTotal.toLocaleString());
    body.appendParagraph('支票總計：NT$ ' + chequeTotal.toLocaleString());
    body.appendParagraph('合計：NT$ ' + (cashTotal + chequeTotal).toLocaleString());

    body.appendParagraph('');
    var footer = body.appendParagraph('列印日期：' + new Date().toLocaleDateString('zh-TW'));
    footer.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    footer.editAsText().setFontSize(8).setForegroundColor('#888888');

    doc.saveAndClose();

    // 轉換為 PDF
    var pdfBlob = doc.getAs('application/pdf');
    var filename = '奉獻報告_' + dateStr + '.pdf';
    pdfBlob.setName(filename);
    var pdfFile = DriveApp.createFile(pdfBlob);

    // 刪除暫時的 Google Doc
    DriveApp.getFileById(doc.getId()).setTrashed(true);

    pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return {
      success: true,
      data: {
        url: pdfFile.getUrl(),
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + pdfFile.getId(),
        filename: filename
      }
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
