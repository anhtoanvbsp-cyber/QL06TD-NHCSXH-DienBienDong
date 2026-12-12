    // This block is embedded in Index.html and runs both inside Apps Script HTML Service AND Google Sites Embed!
    const htnvOnlineProtocol = 'HTNV_06TD_SYNC_V2';
    const htnvWebAppUrl = 'https://script.google.com/macros/s/AKfycbwgJeF4HQmTr_B9kr1bish4FHkPQQcz055g_O195EE3b7z1gMhhxaOizR6ky8Lyf6reZA/exec';
    const htnvSyncToken = 'HTNV_06TD_2026';
    const htnvSyncFields = ['ngay_bg_kt', 'ke_toan_nhan', 'ghi_chu', 'cbtd_nhan_ngay'];
    const htnvBaseline = new Map();       // key = sheet.name (normalized)
    const htnvDirtySheets = new Set();    // key = sheet.name
    const htnvEditSeq = new Map();        // key = sheet.name -> monotonic edit counter
    let htnvRemoteBusy = false;
    let htnvRemoteReady = false;
    let htnvPendingPullSheetName = null;
    let htnvPendingPush = false;

    function htnvSheetKey(name) {
      return String(name || '').trim();
    }

    function htnvFindSheetByName(name) {
      const key = htnvSheetKey(name).toLowerCase();
      return appSheets.find(s => htnvSheetKey(s.name).toLowerCase() === key) || null;
    }

    async function htnvRpcCall(input) {
      if (window.google && google.script && google.script.run) {
        return new Promise((resolve, reject) => {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)
            .htnvRpc({ protocol: htnvOnlineProtocol, ...input });
        });
      }
      const actor = (typeof currentOfficer !== 'undefined' && currentOfficer && currentOfficer.username)
        ? currentOfficer.username
        : 'sites-online';
      const res = await fetch(htnvWebAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          protocol: htnvOnlineProtocol,
          token: htnvSyncToken,
          actor: actor,
          ...input
        })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || data.status === 'error') {
        throw new Error((data && (data.error || data.message)) || 'Lỗi phản hồi từ Cloud');
      }
      return data;
    }

    function htnvSnapshot(row) {
      const out = {};
      htnvSyncFields.forEach(field => out[field] = field === 'ke_toan_nhan' ? !!row[field] : String(row[field] || ''));
      return out;
    }

    function htnvStatus(message, cloudBadgeText, isError) {
      const label = document.getElementById('lblLastSyncTime');
      if (label) label.textContent = message;
      const inlineHist = document.getElementById('inlineLatestHistoryText');
      if (inlineHist && message) inlineHist.textContent = message;
      const badge = document.getElementById('lblHeaderAutoSyncStatus');
      if (badge) badge.textContent = htnvRemoteReady ? 'ONLINE' : 'CHƯA ĐỒNG BỘ';
      const cloudBadge = document.getElementById('cloudSyncCountBadge');
      if (cloudBadge) {
        if (cloudBadgeText) cloudBadge.textContent = cloudBadgeText;
        else if (message) cloudBadge.textContent = (isError ? '⚠️ ' : '☁ ') + message;
        cloudBadge.className = isError
          ? 'px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[11px] shadow-sm'
          : 'px-2 py-0.5 rounded bg-sky-600 text-white font-bold text-[11px] shadow-sm';
      }
    }

    function htnvParseSheetMonthOrder(name) {
      const m = /th[aá]ng\s*(\d{1,2})\D+(\d{4})/i.exec(String(name || ''));
      return m ? (Number(m[2]) * 100 + Number(m[1])) : 0;
    }

    async function htnvSyncRemoteSheetList(selectNewest) {
      const result = await htnvRpcCall({ action: 'listSheets' });
      if (result.status !== 'ok' || !Array.isArray(result.sheets)) return;
      let addedNew = false;
      let newestIdx = -1;
      let newestOrder = -1;
      result.sheets.forEach(remote => {
        const name = htnvSheetKey(remote.name);
        if (!name) return;
        let idx = appSheets.findIndex(s => htnvSheetKey(s.name).toLowerCase() === name.toLowerCase());
        if (idx < 0) {
          const newSheet = { name: name, rows: [] };
          const insertAt = appSheets.findIndex(s => s.name.toLowerCase().includes('sai sót'));
          if (insertAt >= 0) {
            appSheets.splice(insertAt, 0, newSheet);
            idx = insertAt;
          } else {
            appSheets.push(newSheet);
            idx = appSheets.length - 1;
          }
          addedNew = true;
        }
        const order = htnvParseSheetMonthOrder(name);
        if (order >= newestOrder) {
          newestOrder = order;
          newestIdx = idx;
        }
      });
      if (addedNew || (selectNewest && newestIdx >= 0 && newestIdx !== currentSheetIdx)) {
        if (selectNewest && newestIdx >= 0) {
          currentSheetIdx = newestIdx;
        }
        renderSheetTabs();
      }
    }

    async function htnvPullSheetByName(sheetName, showMessages) {
      const keyName = htnvSheetKey(sheetName);
      const sheet = htnvFindSheetByName(keyName);
      if (!sheet || sheet.name.toLowerCase().includes('sai sót')) return;
      if (htnvDirtySheets.has(keyName)) {
        if (showMessages) showToast('Còn thay đổi chưa gửi. Hãy bấm Lưu ngay trước khi tải lại.');
        return;
      }
      const result = await htnvRpcCall({ action: 'pull', sheetName: sheet.name });
      if (result.status !== 'ok' || !Array.isArray(result.rows)) throw new Error(result.error || 'Không đọc được bảng 06TD');
      const dgdLookup = new Map();
      if (typeof ADMIN_STRUCTURE !== 'undefined' && Array.isArray(ADMIN_STRUCTURE)) {
        ADMIN_STRUCTURE.forEach(x => {
          (x.dgds || []).forEach(d => {
            dgdLookup.set(String(d.dgd_name || '').trim().toLowerCase(), {
              xa_code: x.xa_code,
              xa_name: x.xa_name,
              dgd_code: d.dgd_code,
              dgd_name: d.dgd_name
            });
          });
        });
      }
      sheet.rows = result.rows.map(row => {
        const mapped = dgdLookup.get(String(row.dgd_name || '').trim().toLowerCase());
        if (mapped) {
          row.xa_code = mapped.xa_code;
          row.xa_name = mapped.xa_name;
          row.dgd_code = mapped.dgd_code;
          row.dgd_name = mapped.dgd_name;
        }
        return row;
      });
      const baseline = new Map();
      sheet.rows.forEach(row => {
        const key = String(row.ma_mon_vay);
        baseline.set(key, htnvSnapshot(row));
        if (!String(row.ghi_chu || '').trim() && typeof signatureBank !== 'undefined' && signatureBank[key] && signatureBank[key].status === 'mismatch') {
          signatureBank[key].status = 'unverified';
          signatureBank[key].wrongSigDataUrl = '';
        }
      });
      htnvBaseline.set(keyName, baseline);
      htnvRemoteReady = true;
      const activeSheet = appSheets[currentSheetIdx];
      if (activeSheet && htnvSheetKey(activeSheet.name).toLowerCase() === keyName.toLowerCase()) {
        renderSheetTabs();
        renderCurrentSheet();
      }
      const receivedCount = sheet.rows.filter(r => r.ke_toan_nhan).length;
      const timeNow = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      htnvStatus(
        'Đã tải ' + result.rows.length + ' món (' + sheet.name + ') lúc ' + timeNow,
        '☁ Cloud: ' + result.rows.length + ' món (KT nhận ' + receivedCount + ') · ' + timeNow,
        false
      );
      if (showMessages) showToast('Đã tải ' + result.rows.length + ' món mới nhất của ' + sheet.name + ' từ Google Sheet.');
    }

    async function htnvPushSheetByName(sheetName, showMessages) {
      const keyName = htnvSheetKey(sheetName);
      const sheet = htnvFindSheetByName(keyName);
      if (!sheet) { htnvDirtySheets.delete(keyName); return; }
      const baseline = htnvBaseline.get(keyName);
      if (!baseline) throw new Error('Sheet "' + keyName + '" chưa tải xong từ Cloud, hãy bấm Tải Cloud rồi thử lại.');
      const seqBefore = htnvEditSeq.get(keyName) || 0;
      let sent = 0;
      for (const row of sheet.rows) {
        const key = String(row.ma_mon_vay || '');
        const old = baseline.get(key);
        if (!old) continue;
        const now = htnvSnapshot(row);
        const changes = {}, expected = {};
        htnvSyncFields.forEach(field => {
          if (now[field] !== old[field]) {
            changes[field] = now[field];
            expected[field] = old[field];
          }
        });
        if (!Object.keys(changes).length) continue;
        const result = await htnvRpcCall({
          action: 'patch',
          sheetName: sheet.name,
          ma_mon_vay: key,
          changes: changes,
          expected: expected
        });
        if (result.status !== 'ok') throw new Error(key + ': ' + (result.error || 'Máy chủ từ chối'));
        baseline.set(key, now);
        sent++;
      }
      if ((htnvEditSeq.get(keyName) || 0) === seqBefore) {
        htnvDirtySheets.delete(keyName);
      } else {
        htnvPendingPush = true;
      }
      const timeNow = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      const receivedCount = sheet.rows.filter(r => r.ke_toan_nhan).length;
      htnvStatus(
        'Đã lưu Cloud ' + sent + ' món (' + sheet.name + ') lúc ' + timeNow,
        '☁ Cloud: Đã lưu +' + sent + ' · Tổng ' + sheet.rows.length + ' món (KT ' + receivedCount + ')',
        false
      );
      if (showMessages) showToast(sent ? 'Đã cập nhật ' + sent + ' món lên Google Sheet.' : 'Không có thay đổi mới ở bốn cột L–O.');
    }

    function htnvDrainPendingQueue() {
      if (htnvRemoteBusy) return;
      if (htnvPendingPush || htnvDirtySheets.size > 0) {
        htnvPendingPush = false;
        setTimeout(() => window.pushStateToCloudSync(false), 50);
        return;
      }
      if (htnvPendingPullSheetName) {
        const nextName = htnvPendingPullSheetName;
        htnvPendingPullSheetName = null;
        setTimeout(() => window.pullStateFromCloudSync(false, nextName), 50);
      }
    }

    window.triggerAutoPublishGoogleSites = function() {
      if (typeof cloudApplyingRemote !== 'undefined' && cloudApplyingRemote) return;
      const activeSheet = appSheets[currentSheetIdx];
      if (!activeSheet || activeSheet.name.toLowerCase().includes('sai sót')) return;
      const keyName = htnvSheetKey(activeSheet.name);
      htnvEditSeq.set(keyName, (htnvEditSeq.get(keyName) || 0) + 1);
      htnvDirtySheets.add(keyName);
      htnvStatus('Đang lưu thay đổi lên Google Sheet...', '☁ Đang lưu Cloud...', false);
      clearTimeout(window.htnvCloudSyncDebounce);
      window.htnvCloudSyncDebounce = setTimeout(() => window.pushStateToCloudSync(false), 500);
    };

    window.pushStateToCloudSync = async function(showMessages = true) {
      if (htnvRemoteBusy) {
        htnvPendingPush = true;
        return;
      }
      htnvRemoteBusy = true;
      try {
        for (const sheetName of Array.from(htnvDirtySheets)) {
          await htnvPushSheetByName(sheetName, showMessages);
        }
      } catch (error) {
        htnvStatus('Chưa đồng bộ: ' + error.message, '⚠️ Chưa lưu Cloud: ' + error.message, true);
        if (showMessages) showToast('Chưa đồng bộ: ' + error.message);
      } finally {
        htnvRemoteBusy = false;
        htnvDrainPendingQueue();
      }
    };

    window.pullStateFromCloudSync = async function(showMessages = true, specificSheetName = null) {
      const targetSheet = specificSheetName || (appSheets[currentSheetIdx] ? appSheets[currentSheetIdx].name : '');
      if (htnvRemoteBusy) {
        if (targetSheet) htnvPendingPullSheetName = targetSheet;
        return;
      }
      htnvRemoteBusy = true;
      try {
        await htnvSyncRemoteSheetList(false);
        const activeName = specificSheetName || (appSheets[currentSheetIdx] ? appSheets[currentSheetIdx].name : '');
        if (activeName) await htnvPullSheetByName(activeName, showMessages);
      } catch (error) {
        htnvStatus('Chưa tải được bảng chung: ' + error.message, '⚠️ Cloud: ' + error.message, true);
        if (showMessages) showToast('Chưa tải được bảng chung: ' + error.message);
      } finally {
        htnvRemoteBusy = false;
        htnvDrainPendingQueue();
      }
    };

    window.deleteCurrentMonthSheetOnCloud = async function(sheetName) {
      if (htnvRemoteBusy) {
        showToast('Đang bận đồng bộ Cloud, vui lòng chờ 2 giây rồi bấm lại.');
        return false;
      }
      htnvRemoteBusy = true;
      try {
        htnvStatus('Đang xóa sheet "' + sheetName + '" trên Google Sheet...', '⏳ Đang xóa sheet...', false);
        const res = await htnvRpcCall({ action: 'deleteSheet', sheetName: sheetName });
        if (!res || res.status !== 'ok') {
          throw new Error((res && (res.error || res.message)) || 'Không xóa được sheet trên Cloud.');
        }
        const keyName = htnvSheetKey(sheetName);
        const delIdx = appSheets.findIndex(s => htnvSheetKey(s.name).toLowerCase() === keyName.toLowerCase());
        if (delIdx >= 0) appSheets.splice(delIdx, 1);
        htnvBaseline.delete(keyName);
        htnvDirtySheets.delete(keyName);
        currentSheetIdx = Math.max(0, Math.min(currentSheetIdx, appSheets.length - 1));
        if (appSheets[currentSheetIdx] && appSheets[currentSheetIdx].name.toLowerCase().includes('sai sót') && currentSheetIdx > 0) {
          currentSheetIdx = currentSheetIdx - 1;
        }
        renderSheetTabs();
        renderCurrentSheet();
        htnvRemoteBusy = false;
        await window.pullStateFromCloudSync(false);
        showToast('🗑️ Đã xóa sheet "' + sheetName + '" khỏi Google Sheet. Giờ anh có thể đồng bộ lại chỉ riêng PGD!');
        return true;
      } catch (error) {
        htnvStatus('Lỗi xóa sheet: ' + error.message, '⚠️ ' + error.message, true);
        showToast('Lỗi xóa sheet: ' + error.message);
        return false;
      } finally {
        htnvRemoteBusy = false;
      }
    };

    window.triggerImmediateGoogleSitesPublish = function() {
      window.pushStateToCloudSync(true);
    };

    const htnvSelectSheetOriginal = window.selectSheet;
    window.selectSheet = function(idx) {
      htnvSelectSheetOriginal(idx);
      const s = appSheets[currentSheetIdx];
      if (s) window.pullStateFromCloudSync(false, s.name);
    };

    let __htnvOnlineBooted = false;
    function htnvBootOnlineSync() {
      if (__htnvOnlineBooted) return;
      if (!Array.isArray(appSheets) || appSheets.length === 0) {
        setTimeout(htnvBootOnlineSync, 150);
        return;
      }
      __htnvOnlineBooted = true;
      autoPublishSitesEnabled = true;
      (async () => {
        try {
          await htnvSyncRemoteSheetList(true);
        } catch (err) {
          htnvStatus('Chưa tải danh sách sheet: ' + err.message, '⚠️ Cloud: ' + err.message, true);
        }
        await window.pullStateFromCloudSync(false);
      })();
      setInterval(() => {
        if (document.visibilityState === 'visible' && !htnvDirtySheets.size && !htnvRemoteBusy)
          window.pullStateFromCloudSync(false);
      }, 30000);
    }

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', htnvBootOnlineSync);
    } else {
      setTimeout(htnvBootOnlineSync, 200);
    }
    window.addEventListener('load', htnvBootOnlineSync);
