/**
 * Email 通知服務
 * 使用 GmailApp 內建功能發送通知（取代原本的 Gmail API OAuth 方式）
 */

/**
 * 發送新採購申請通知
 * 對應原始：sendNewRequestNotification()
 * @param {Object} requirementData - 採購需求資料
 */
function sendNewRequestNotification_(requirementData) {
  try {
    // 查找所有啟用通知的使用者
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var recipients = [];
    for (var i = 0; i < users.length; i++) {
      if (users[i].wantsNewRequestNotification && users[i].email) {
        recipients.push(users[i].email);
      }
    }

    if (recipients.length === 0) {
      Logger.log('沒有使用者訂閱新採購申請通知');
      return;
    }

    var subject = '[新採購申請] ' + (requirementData.requesterName || '使用者') + ' 申請了 ' + requirementData.text;
    var priorityText = requirementData.priority === 'urgent' ? '緊急' : '一般';

    var htmlBody = '<div style="font-family: sans-serif; max-width: 600px;">'
      + '<h3 style="color: #333;">新的採購申請通知</h3>'
      + '<p>您好，系統收到一筆新的採購申請，詳情如下：</p>'
      + '<table style="border-collapse: collapse; width: 100%;">'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">申請人</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.requesterName || '') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">品項</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.text || '') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">規格/描述</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.description || '無') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">會計科目</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.accountingCategory || '未分類') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">優先級</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + priorityText + '</td></tr>'
      + '</table>'
      + '<p style="color: #888; font-size: 12px; margin-top: 16px;">此為系統自動發送郵件，請勿回覆</p>'
      + '</div>';

    GmailApp.sendEmail(
      recipients.join(','),
      subject,
      '新的採購申請：' + requirementData.text, // 純文字版本
      {
        htmlBody: htmlBody,
        name: '採購板系統'
      }
    );

    Logger.log('新採購申請通知已發送給 ' + recipients.length + ' 位使用者');
  } catch (e) {
    Logger.log('發送新採購申請通知失敗：' + e.message);
  }
}

/**
 * 發送購買完成通知
 * 對應原始：sendPurchaseCompleteNotification()
 * @param {Object} requirementData - 採購需求資料
 * @param {string} originalRequesterId - 原始申請者的使用者 ID
 */
function sendPurchaseCompleteNotification_(requirementData, originalRequesterId) {
  try {
    if (!originalRequesterId) {
      Logger.log('缺少原始申請者 ID，跳過通知');
      return;
    }

    // 查找原始申請者
    var users = getAllRows(SHEET_NAMES.USERS, USER_HEADERS);
    var requester = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === originalRequesterId) {
        requester = users[i];
        break;
      }
    }

    if (!requester) {
      Logger.log('找不到原始申請者，跳過通知');
      return;
    }

    if (!requester.wantsPurchaseCompleteNotification) {
      Logger.log('原始申請者未啟用購買完成通知');
      return;
    }

    if (!requester.email) {
      Logger.log('原始申請者沒有 email，跳過通知');
      return;
    }

    var subject = '[採購完成] 您的申請「' + requirementData.text + '」已由 ' + (requirementData.purchaserName || '系統') + ' 完成購買';

    var formattedAmount = requirementData.purchaseAmount
      ? 'NT$ ' + Number(requirementData.purchaseAmount).toLocaleString()
      : '未填';

    var htmlBody = '<div style="font-family: sans-serif; max-width: 600px;">'
      + '<h3 style="color: #333;">採購完成通知</h3>'
      + '<p>您好，您提出的採購申請已完成購買，詳情如下：</p>'
      + '<table style="border-collapse: collapse; width: 100%;">'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">品項</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.text || '') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">規格/描述</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.description || '無') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">會計科目</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.accountingCategory || '未分類') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">購買金額</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + formattedAmount + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">購買者</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.purchaserName || '') + '</td></tr>'
      + '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">購買日期</td>'
      + '<td style="padding: 8px; border: 1px solid #ddd;">' + (requirementData.purchaseDate || '') + '</td></tr>';

    if (requirementData.purchaseNotes) {
      htmlBody += '<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">備註</td>'
        + '<td style="padding: 8px; border: 1px solid #ddd;">' + requirementData.purchaseNotes + '</td></tr>';
    }

    htmlBody += '</table>'
      + '<p style="color: #888; font-size: 12px; margin-top: 16px;">此為系統自動發送郵件，請勿回覆</p>'
      + '</div>';

    GmailApp.sendEmail(
      requester.email,
      subject,
      '採購完成：' + requirementData.text,
      {
        htmlBody: htmlBody,
        name: '採購板系統'
      }
    );

    Logger.log('購買完成通知已發送給 ' + requester.email);
  } catch (e) {
    Logger.log('發送購買完成通知失敗：' + e.message);
  }
}
