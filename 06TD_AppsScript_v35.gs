// =========================================================================
// MÃ GOOGLE APPS SCRIPT (06TD.gs) PHIÊN BẢN v31 - LƯU ẢNH CHỮ KÝ TRỰC TIẾP VÀO TAB KHO_ANH_CHU_KY TRONG GOOGLE SHEET (KHÔNG CẦN QUYỀN DRIVEAPP!)
// Lưu đồng thời vào: (1) PropertiesService (từng dòng riêng T_..., không mất dữ liệu tháng 10)
//                    (2) Google Sheet gốc THEO DÕI 06 HÀNG THÁNG (tự động cập nhật cột L, M, N, O)
// Đồng bộ mới v17:   (3) doPost syncFromOracle từ app HTNV (chỉ PGD Điện Biên Đông) -> tự tạo sheet tháng mới
//                    (4) doGet api=extra_sheets (JSONP) -> web tự hiện sheet tháng mới (Thang 11 2026, Thang 12 2026...)
//                    (5) doGet api=delete_sheet (JSONP) -> Admin xoá sheet đồng bộ nhầm (VD: đồng bộ toàn tỉnh)
// =========================================================================
var HTNV_SPREADSHEET_ID = "1_64muyijk9bCbxF6pAwnrK6ER1-5MNXIWOlthcxwGtk";
var SHEET_ID = HTNV_SPREADSHEET_ID;
var HTNV_SYNC_TOKEN = "HTNV_06TD_2026";

var HTNV_STANDARD_HIERARCHY = [
  {
    xa_code: "I", xa_name: "Xã Mường Luân",
    dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Chiềng Sơ" },
      { dgd_code: "B", dgd_name: "ĐGD Luân Giói" },
      { dgd_code: "C", dgd_name: "ĐGD Mường Luân" }
    ]
  },
  {
    xa_code: "II", xa_name: "Xã Na Son",
    dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Keo Lôm" },
      { dgd_code: "B", dgd_name: "ĐGD Na Son 2" },
      { dgd_code: "C", dgd_name: "ĐGD Na Son" }
    ]
  },
  {
    xa_code: "III", xa_name: "Xã Phình Giàng",
    dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Pú Hồng" },
      { dgd_code: "B", dgd_name: "ĐGD Phình Giàng" }
    ]
  },
  {
    xa_code: "IV", xa_name: "Xã Pu Nhi",
    dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Nong U" },
      { dgd_code: "B", dgd_name: "ĐGD Pu Nhi" }
    ]
  },
  {
    xa_code: "V", xa_name: "Xã Tìa Dình",
    dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Tìa Dình 2" },
      { dgd_code: "B", dgd_name: "ĐGD Tìa Dình" }
    ]
  },
  {
    xa_code: "VI", xa_name: "Xã Xa Dung",
    dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Xa Dung 2" },
      { dgd_code: "B", dgd_name: "ĐGD Xa Dung" }
    ]
  }
];

function outputJsonOrJsonp(obj, callbackName) {
  var jsonText = JSON.stringify(obj);
  if (callbackName && /^[a-zA-Z0-9_$.]+$/.test(callbackName)) {
    return ContentService.createTextOutput(callbackName + "(" + jsonText + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonText)
    .setMimeType(ContentService.MimeType.JSON);
}

function countSavedTickKeys() {
  var allProps = PropertiesService.getScriptProperties().getProperties();
  var c = 0;
  Object.keys(allProps).forEach(function(k) {
    if (k.indexOf("T_") === 0) c++;
  });
  return c;
}

function writeTickToGoogleSheet(sheetName, soku, ktVal, bgDate, ghiChu, cbtdDate) {
  if (!HTNV_SPREADSHEET_ID || !sheetName || !soku) return;
  try {
    var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
    var sh = ss.getSheetByName(sheetName);
    if (!sh) return;
    var lastRow = sh.getLastRow();
    if (lastRow < 2) return;
    var sokuVals = sh.getRange(2, 7, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < sokuVals.length; i++) {
      if (String(sokuVals[i][0]).trim() === String(soku).trim()) {
        var rowNum = i + 2;
        sh.getRange(rowNum, 12, 1, 4).setValues([[
          bgDate || "",
          ktVal ? "Đã nhận" : "",
          ghiChu || "",
          cbtdDate || ""
        ]]);
        break;
      }
    }
  } catch (err) {}
}

function parseMonthOrderFromSheetName(name) {
  var s = String(name || "").trim();
  if (!s) return 0;
  var m = s.match(/^(?:th[aá]ng|thang)\s*(\d{1,2})\s*[-/.\s]\s*(\d{4})$/i);
  if (!m) return 0;
  var month = parseInt(m[1], 10);
  var year = parseInt(m[2], 10);
  if (month < 1 || month > 12 || year < 2020 || year > 2100) return 0;
  return year * 100 + month;
}

function normalizeVnKey(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function resolveHierarchyByNames(xaName, dgdName) {
  var nXa = normalizeVnKey(xaName);
  var nDgd = normalizeVnKey(dgdName);
  // Strip common prefixes like "dgd", "diem gd", "diem giao dich", "xa", "thi tran"
  var cleanDgd = nDgd.replace(/^(?:dgd|diem\s*gd|diem\s*giao\s*dich)\s+/i, "").trim();
  var cleanXa = nXa.replace(/^(?:xa|thi\s*tran)\s+/i, "").trim();

  var foundXa = null;
  var foundDgd = null;

  // Pass 1: exact match on stripped ĐGD name (prevents "na son 2" matching "na son")
  if (cleanDgd) {
    for (var i = 0; i < HTNV_STANDARD_HIERARCHY.length; i++) {
      var x1 = HTNV_STANDARD_HIERARCHY[i];
      for (var j = 0; j < x1.dgds.length; j++) {
        var d1 = x1.dgds[j];
        var d1Clean = normalizeVnKey(d1.dgd_name).replace(/^dgd\s+/, "").trim();
        if (cleanDgd === d1Clean) {
          foundXa = x1;
          foundDgd = d1;
          break;
        }
      }
      if (foundDgd) break;
    }
  }

  // Pass 2: substring match on stripped ĐGD name (longer names checked first: "na son 2" before "na son")
  if (!foundDgd && cleanDgd) {
    var bestLen = 0;
    for (var i2 = 0; i2 < HTNV_STANDARD_HIERARCHY.length; i2++) {
      var x2 = HTNV_STANDARD_HIERARCHY[i2];
      for (var j2 = 0; j2 < x2.dgds.length; j2++) {
        var d2 = x2.dgds[j2];
        var d2Clean = normalizeVnKey(d2.dgd_name).replace(/^dgd\s+/, "").trim();
        if (d2Clean.length > bestLen && (cleanDgd.indexOf(d2Clean) >= 0 || d2Clean.indexOf(cleanDgd) >= 0)) {
          bestLen = d2Clean.length;
          foundXa = x2;
          foundDgd = d2;
        }
      }
    }
  }

  // Pass 3: match Xã if ĐGD didn't match
  if (!foundXa && cleanXa) {
    for (var i3 = 0; i3 < HTNV_STANDARD_HIERARCHY.length; i3++) {
      var x3 = HTNV_STANDARD_HIERARCHY[i3];
      var x3Clean = normalizeVnKey(x3.xa_name).replace(/^xa\s+/, "").trim();
      if (cleanXa === x3Clean || cleanXa.indexOf(x3Clean) >= 0 || x3Clean.indexOf(cleanXa) >= 0) {
        foundXa = x3;
        break;
      }
    }
  }

  if (!foundXa) foundXa = HTNV_STANDARD_HIERARCHY[0];
  if (!foundDgd) foundDgd = foundXa.dgds[0];

  return {
    xa_code: foundXa.xa_code,
    xa_name: foundXa.xa_name,
    dgd_code: foundDgd.dgd_code,
    dgd_name: foundDgd.dgd_name
  };
}

function normalizeHdtServer(raw) {
  var s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  var u = s.toUpperCase();
  if (u === "11" || u === "01" || u === "HND" || u.indexOf("NÔNG DÂN") >= 0 || u.indexOf("NONG DAN") >= 0) return "HND";
  if (u === "12" || u === "02" || u === "HPN" || u === "HLHPN" || u === "PN" || u.indexOf("PHỤ NỮ") >= 0 || u.indexOf("PHU NU") >= 0) return "HLHPN";
  if (u === "13" || u === "03" || u === "HCCB" || u === "CCB" || u.indexOf("CỰU CHIẾN BINH") >= 0 || u.indexOf("CUU CHIEN BINH") >= 0) return "CCB";
  if (u === "14" || u === "04" || u === "ĐTN" || u === "DTN" || u === "TN" || u.indexOf("THANH NIÊN") >= 0 || u.indexOf("THANH NIEN") >= 0 || u.indexOf("ĐOÀN") >= 0) return "ĐTN";
  return s;
}

function readSheetRowsForExtraApi(sh) {
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  var lastCol = Math.max(sh.getLastColumn(), 16);
  var values = sh.getRange(1, 1, lastRow, Math.min(lastCol, 16)).getDisplayValues();
  var out = [];
  var curXaName = "";
  var curDgdName = "";

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var colA = String(row[0] || "").trim();
    var colB = String(row[1] || "").trim();
    var colC = String(row[2] || "").trim();
    var colD = String(row[3] || "").trim();
    var colE = String(row[4] || "").trim();
    var colF = String(row[5] || "").trim();
    var colG = String(row[6] || "").trim();

    // Detect Xã header row (Unicode-safe regex, NEVER use \b after ã!)
    if (!colG && (/^xã(?:\s|$)/i.test(colC) || (/^(I|II|III|IV|V|VI)$/i.test(colA) && colC))) {
      curXaName = colC;
      curDgdName = "";
      continue;
    }
    // Detect ĐGD header row (either starts with ĐGD/Điểm GD/Điểm giao dịch OR colB is A/B/C with no loan number)
    if (!colG && (/^(đgd|điểm\s*gd|điểm\s*giao\s*dịch)(?:\s|$)/i.test(colC) || (/^[A-F]$/i.test(colB) && colC))) {
      curDgdName = colC;
      continue;
    }

    // Data loan row: must have Mã món vay (col G)
    if (!colG || /^mã\s*món\s*vay$/i.test(colG) || /^tổng/i.test(colC)) continue;

    var rawMoney = String(row[8] || "0").replace(/[^0-9.-]/g, "");
    var moneyNum = Number(rawMoney) || 0;
    var ktRaw = String(row[12] || "").trim().toLowerCase();
    var ktFlag = (ktRaw === "đã nhận" || ktRaw === "da nhan" || ktRaw === "1" || ktRaw === "true" || ktRaw === "x") ? 1 : 0;

    // Resolve hierarchy using the row's own colC (ĐGD name) first, then current section headers
    var hRow = resolveHierarchyByNames(curXaName, colC || curDgdName);

    out.push([
      hRow.xa_code,
      hRow.xa_name,
      hRow.dgd_code,
      hRow.dgd_name,
      colD,                         // to_truong
      colE,                         // ma_kh
      colF,                         // ten_kh
      colG,                         // ma_mon_vay
      String(row[7] || "").trim(),  // chuong_trinh
      moneyNum,                     // so_tien
      String(row[9] || "").trim(),  // ngay_gn
      normalizeHdtServer(row[10]),  // hdt
      String(row[11] || "").trim(), // ngay_bg_kt (col L)
      ktFlag,                       // ke_toan_nhan (col M)
      String(row[13] || "").trim(), // ghi_chu (col N)
      String(row[14] || "").trim(), // cbtd_nhan_ngay (col O)
      String(row[15] || "").trim()  // muc_dich (col P)
    ]);
  }
  return out;
}

function clearExtraSheetsServerCache() {
  try {
    CacheService.getScriptCache().remove("HTNV_EXTRA_SHEETS_V1");
  } catch (e) {}
}

function getExtraMonthSheetsObject(includeOld) {
  if (!includeOld) {
    try {
      var cached = CacheService.getScriptCache().get("HTNV_EXTRA_SHEETS_V1");
      if (cached) {
        var parsed = JSON.parse(cached);
        if (parsed && parsed.status === "ok" && Array.isArray(parsed.sheets)) {
          return parsed;
        }
      }
    } catch (cacheErr) {}
  }

  var sheetsOut = [];
  var purposeMap = {};
  try {
    var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
    var allSheets = ss.getSheets();
    var candidates = [];
    for (var i = 0; i < allSheets.length; i++) {
      var sh = allSheets[i];
      var name = sh.getName();
      var order = parseMonthOrderFromSheetName(name);
      // Only pull monthly sheets strictly newer than Thang 10 2026 (202610)
      if (order > 202610 || (includeOld && order > 0)) {
        candidates.push({ sh: sh, name: name, order: order });
      } else if (order > 0 && sh.getLastRow() >= 2 && sh.getLastColumn() >= 16) {
        // Hydrate Mục đích sử dụng vốn (col P) for older sheets if synced from HTNV
        var oldVals = sh.getRange(2, 7, sh.getLastRow() - 1, 10).getDisplayValues();
        for (var o = 0; o < oldVals.length; o++) {
          var sokuOld = String(oldVals[o][0] || "").trim();
          var mdOld = String(oldVals[o][9] || "").trim();
          if (sokuOld && mdOld) purposeMap[sokuOld] = mdOld;
        }
      }
    }
    candidates.sort(function(a, b) { return a.order - b.order; });
    for (var j = 0; j < candidates.length; j++) {
      var rows = readSheetRowsForExtraApi(candidates[j].sh);
      if (rows.length > 0) {
        sheetsOut.push({ name: candidates[j].name, order: candidates[j].order, rows: rows });
        for (var rIdx = 0; rIdx < rows.length; rIdx++) {
          if (rows[rIdx][7] && rows[rIdx][16]) {
            purposeMap[rows[rIdx][7]] = rows[rIdx][16];
          }
        }
      }
    }
  } catch (err) {
    return { status: "error", message: String(err), sheets: [], purposeMap: {} };
  }
  var resultObj = { status: "ok", version: "v35", sheets: sheetsOut, purposeMap: purposeMap };
  if (!includeOld) {
    try {
      var jsonStr = JSON.stringify(resultObj);
      if (jsonStr.length < 95000) {
        CacheService.getScriptCache().put("HTNV_EXTRA_SHEETS_V1", jsonStr, 60);
      }
    } catch (putErr) {}
  }
  return resultObj;
}

function getOldMonthSheetsObject(targetSheetName) {
  var sheetsOut = [];
  var purposeMap = {};
  try {
    var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
    var allSheets = ss.getSheets();
    var targetOrder = targetSheetName ? parseMonthOrderFromSheetName(targetSheetName) : 0;
    var candidates = [];
    for (var i = 0; i < allSheets.length; i++) {
      var sh = allSheets[i];
      var name = sh.getName();
      var order = parseMonthOrderFromSheetName(name);
      if (order > 0 && order <= 202610) {
        if (targetOrder > 0 && order !== targetOrder) continue;
        candidates.push({ sh: sh, name: name, order: order });
      }
    }
    candidates.sort(function(a, b) { return a.order - b.order; });
    for (var j = 0; j < candidates.length; j++) {
      var rows = readSheetRowsForExtraApi(candidates[j].sh);
      if (rows.length > 0) {
        sheetsOut.push({ name: candidates[j].name, order: candidates[j].order, rows: rows });
        for (var rIdx = 0; rIdx < rows.length; rIdx++) {
          if (rows[rIdx][7] && rows[rIdx][16]) {
            purposeMap[rows[rIdx][7]] = rows[rIdx][16];
          }
        }
      }
    }
  } catch (err) {
    return { status: "error", message: String(err), sheets: [], purposeMap: {} };
  }
  return { status: "ok", version: "v35", sheets: sheetsOut, purposeMap: purposeMap };
}

function getExtraMonthSheetsForClient() {
  return JSON.stringify(getExtraMonthSheetsObject());
}

function deleteSheetByNameSafe(sheetName, token) {
  if (String(token || "") !== HTNV_SYNC_TOKEN) {
    return { status: "error", message: "Sai mã bảo mật đồng bộ." };
  }
  var target = String(sheetName || "").trim();
  if (!target) {
    return { status: "error", message: "Thiếu tên sheet cần xoá." };
  }
  if (target.toLowerCase().indexOf("sai sót") >= 0 || target.toLowerCase().indexOf("sai sot") >= 0) {
    return { status: "error", message: "Không được phép xoá sheet Tổng hợp thiếu, sai sót." };
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
    var all = ss.getSheets();
    if (all.length <= 1) {
      return { status: "error", message: "Không thể xoá sheet cuối cùng trong file." };
    }
    var sh = ss.getSheetByName(target);
    if (!sh) {
      return { status: "error", message: "Không tìm thấy sheet: " + target };
    }
    ss.deleteSheet(sh);
    clearExtraSheetsServerCache();
    return { status: "ok", deleted: target };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function syncFromOraclePayload(payload) {
  if (!payload || String(payload.token || "") !== HTNV_SYNC_TOKEN) {
    return { status: "error", message: "Token đồng bộ không hợp lệ." };
  }
  var sheetName = String(payload.sheetName || "").trim();
  var incomingRows = Array.isArray(payload.rows) ? payload.rows : [];
  if (!sheetName) {
    return { status: "error", message: "Thiếu tên sheet tháng đồng bộ." };
  }
  if (incomingRows.length === 0) {
    return { status: "ok", sheetName: sheetName, added: 0, inserted: 0, skipped: 0, createdNew: false, message: "Không có món giải ngân nào để đồng bộ." };
  }

  // Bảo vệ máy chủ: CHỈ nhận dữ liệu đồng bộ từ PGD Điện Biên Đông (006310)
  for (var chk = 0; chk < incomingRows.length; chk++) {
    var rowUnit = String((incomingRows[chk] && incomingRows[chk].ma_don_vi) || "").trim();
    if (rowUnit && rowUnit !== "006310") {
      return {
        status: "error",
        message: "Từ chối đồng bộ 06/TD: Google Sheet này chỉ nhận dữ liệu của PGD Điện Biên Đông (006310), không nhận mã đơn vị " + rowUnit + "."
      };
    }
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
    var sh = ss.getSheetByName(sheetName);
    if (!sh) {
      // Khớp sheet tháng theo thứ tự tháng/năm (VD: "Thang 1 2026" khớp "THÁNG 1 2026" hoặc "THANG 9 2025")
      var targetOrder = parseMonthOrderFromSheetName(sheetName);
      if (targetOrder > 0) {
        var existingSheets = ss.getSheets();
        for (var exIdx = 0; exIdx < existingSheets.length; exIdx++) {
          if (parseMonthOrderFromSheetName(existingSheets[exIdx].getName()) === targetOrder) {
            sh = existingSheets[exIdx];
            sheetName = sh.getName();
            break;
          }
        }
      }
    }
    var createdNewSheet = false;

    if (!sh) {
      // Insert new monthly sheet right before "Tổng hợp thiếu, sai sót" if present
      var allSheets = ss.getSheets();
      var insertIdx = allSheets.length;
      for (var s = 0; s < allSheets.length; s++) {
        var nLow = allSheets[s].getName().toLowerCase();
        if (nLow.indexOf("sai sót") >= 0 || nLow.indexOf("sai sot") >= 0) {
          insertIdx = s;
          break;
        }
      }
      sh = ss.insertSheet(sheetName, insertIdx);
      createdNewSheet = true;
      var headers = [[
        "STT", "STT ĐGD", "Xã, ĐGD", "Tổ trưởng", "Mã KH", "Tên KH",
        "Mã món vay", "Chương trình", "Số tiền GN", "Ngày GN", "HĐT",
        "Ngày BG Kế Toán", "Kế Toán đã nhận", "GHI CHÚ", "CBTD nhận ngày", "Mục đích sử dụng vốn"
      ]];
      sh.getRange(1, 1, 1, 16).setValues(headers).setFontWeight("bold").setBackground("#0f766e").setFontColor("#ffffff");
      sh.setFrozenRows(1);
    }

    // Collect existing Mã món vay (col G) & map row index for filling col P if empty
    var lastRow = sh.getLastRow();
    var existingMap = {};
    var existingRowsData = [];
    if (lastRow >= 2) {
      var colCount = Math.max(sh.getLastColumn(), 16);
      existingRowsData = sh.getRange(2, 1, lastRow - 1, Math.min(colCount, 16)).getDisplayValues();
      for (var i = 0; i < existingRowsData.length; i++) {
        var sokuEx = String(existingRowsData[i][6] || "").trim();
        if (sokuEx) {
          existingMap[sokuEx] = i + 2;
        }
      }
    }

    var toAppend = [];
    var purposeUpdates = [];
    var skippedCount = 0;

    for (var k = 0; k < incomingRows.length; k++) {
      var item = incomingRows[k] || {};
      var soku = String(item.ma_mon_vay || item.soku || "").trim();
      if (!soku) continue;
      var purpose = String(item.muc_dich_vay || item.muc_dich || "").trim();

      if (existingMap[soku]) {
        skippedCount++;
        // Only fill col P (16) if currently empty; NEVER touch cols L-O!
        var exRowIdx = existingMap[soku];
        var exPurpose = String((existingRowsData[exRowIdx - 2] && existingRowsData[exRowIdx - 2][15]) || "").trim();
        if (!exPurpose && purpose) {
          purposeUpdates.push({ row: exRowIdx, val: purpose });
        }
        continue;
      }

      var hInfo = resolveHierarchyByNames(item.xa_name || item.ten_xa || "", item.dgd_name || item.ten_dgd || "");
      toAppend.push({
        xa_code: hInfo.xa_code,
        xa_name: hInfo.xa_name,
        dgd_code: hInfo.dgd_code,
        dgd_name: hInfo.dgd_name,
        to_truong: String(item.to_truong || "").trim(),
        ma_kh: String(item.ma_kh || "").trim(),
        ten_kh: String(item.ten_kh || "").trim(),
        ma_mon_vay: soku,
        chuong_trinh: String(item.chuong_trinh || "").trim(),
        so_tien: Number(item.so_tien || 0),
        ngay_gn: String(item.ngay_gn || "").trim(),
        hdt: normalizeHdtServer(item.hdt),
        muc_dich: purpose
      });
      existingMap[soku] = -1;
    }

    // Ensure col P header exists on older sheets
    if ((purposeUpdates.length > 0 || toAppend.length > 0) && !String(sh.getRange(1, 16).getDisplayValue() || "").trim()) {
      sh.getRange(1, 16).setValue("Mục đích sử dụng vốn").setFontWeight("bold");
    }

    // Apply col P updates for existing rows
    for (var u = 0; u < purposeUpdates.length; u++) {
      sh.getRange(purposeUpdates[u].row, 16).setValue(purposeUpdates[u].val);
    }

    // Group new rows by Xã -> ĐGD and append cleanly
    if (toAppend.length > 0) {
      toAppend.sort(function(a, b) {
        if (a.xa_code !== b.xa_code) return a.xa_code.localeCompare(b.xa_code);
        if (a.dgd_code !== b.dgd_code) return a.dgd_code.localeCompare(b.dgd_code);
        return a.ten_kh.localeCompare(b.ten_kh);
      });

      var rowsMatrix = [];
      var lastXa = "";
      var lastDgd = "";
      var stt = Object.keys(existingMap).length - toAppend.length;
      if (stt < 0) stt = 0;

      for (var m = 0; m < toAppend.length; m++) {
        var rItem = toAppend[m];
        if (rItem.xa_name !== lastXa) {
          rowsMatrix.push([rItem.xa_code, "", rItem.xa_name, "", "", "", "", "", "", "", "", "", "", "", "", ""]);
          lastXa = rItem.xa_name;
          lastDgd = "";
        }
        if (rItem.dgd_name !== lastDgd) {
          rowsMatrix.push(["", rItem.dgd_code, rItem.dgd_name, "", "", "", "", "", "", "", "", "", "", "", "", ""]);
          lastDgd = rItem.dgd_name;
        }
        stt++;
        rowsMatrix.push([
          stt, "", rItem.dgd_name, rItem.to_truong, rItem.ma_kh, rItem.ten_kh,
          "'" + rItem.ma_mon_vay, rItem.chuong_trinh, rItem.so_tien, rItem.ngay_gn, rItem.hdt,
          "", "", "", "", rItem.muc_dich
        ]);
      }

      var startWriteRow = Math.max(sh.getLastRow() + 1, 2);
      sh.getRange(startWriteRow, 1, rowsMatrix.length, 16).setValues(rowsMatrix);
    }

    if (createdNewSheet || toAppend.length > 0 || purposeUpdates.length > 0) {
      clearExtraSheetsServerCache();
    }

    return {
      status: "ok",
      version: "v17",
      sheetName: sheetName,
      createdNew: createdNewSheet,
      createdNewSheet: createdNewSheet,
      added: toAppend.length,
      inserted: toAppend.length,
      skipped: skippedCount,
      updatedPurposes: purposeUpdates.length,
      totalReceived: incomingRows.length
    };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- v18: QUẢN LÝ TÀI KHOẢN CHỤP CHỮ KÝ & GỬI EMAIL XÁC NHẬN ---
function clearSigAccountsServerCache() {
  try { CacheService.getScriptCache().remove("HTNV_SIG_ACC_CACHE_V1"); } catch (e) {}
}

function loadSigAccountsServer() {
  try {
    var cached = CacheService.getScriptCache().get("HTNV_SIG_ACC_CACHE_V1");
    if (cached) {
      var arr = JSON.parse(cached);
      if (Array.isArray(arr)) return arr;
    }
  } catch (ce) {}
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty("SIG_ACCOUNTS_JSON");
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        try { if (raw.length < 90000) CacheService.getScriptCache().put("HTNV_SIG_ACC_CACHE_V1", raw, 60); } catch (pe) {}
        return parsed;
      }
    } catch (e) {}
  }
  return [];
}

function syncSigAccountsToSheet(accounts) {
  try {
    var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
    var sh = ss.getSheetByName("TK_CHUP_CHU_KY");
    if (!sh) sh = ss.insertSheet("TK_CHUP_CHU_KY");
    sh.clearContents();
    var header = ["Email", "Họ tên", "SĐT", "Trạng thái", "Phạm vi Xã", "Phạm vi ĐGD", "Phạm vi Hội", "Ngày tạo", "Ngày duyệt"];
    var rows = [header];
    for (var i = 0; i < accounts.length; i++) {
      var a = accounts[i];
      rows.push([
        a.email || "", a.fullName || "", a.phone || "", a.status || "pending",
        (a.allowedXaCodes || []).join(", "), (a.allowedDgdNames || []).join(", "), (a.allowedHdts || []).join(", "),
        a.createdAt || "", a.approvedAt || ""
      ]);
    }
    sh.getRange(1, 1, rows.length, header.length).setValues(rows);
  } catch (e) {}
}

function registerSigUserServer(accJson, adminEmail) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var acc = JSON.parse(accJson);
    if (!acc || !acc.email) return { status: "error", message: "Thiếu email" };
    var list = loadSigAccountsServer();
    var emailLow = String(acc.email).toLowerCase();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].email || "").toLowerCase() === emailLow) {
        return { status: "exists", message: "Email đã tồn tại" };
      }
    }
    acc.status = "pending";
    list.unshift(acc);
    PropertiesService.getScriptProperties().setProperty("SIG_ACCOUNTS_JSON", JSON.stringify(list));
    clearSigAccountsServerCache();
    syncSigAccountsToSheet(list);
    var mailToAdminOk = false;
    var mailToUserOk = false;
    var mailErrTxt = "";
    var adm = adminEmail || "anhtoanvbsp@gmail.com";
    try {
      MailApp.sendEmail({
        to: adm,
        subject: "[06/TD NHCSXH] Yêu cầu duyệt tài khoản đăng ký online: " + (acc.fullName || emailLow),
        body: "Có yêu cầu đăng ký tài khoản online mới đang CHỜ DUYỆT:\n\n"
          + "- Họ tên: " + (acc.fullName || "") + "\n"
          + "- Email đăng ký: " + emailLow + "\n"
          + "- SĐT: " + (acc.phone || "") + "\n"
          + "- Xã đề xuất: " + ((acc.allowedXaCodes || []).join(", ")) + "\n"
          + "- Điểm GD đề xuất: " + ((acc.allowedDgdNames || []).join(", ")) + "\n"
          + "- Tổ chức Hội: " + ((acc.allowedHdts || []).join(", ")) + "\n\n"
          + "Vui lòng mở phần mềm Quản lý Mẫu 06/TD -> Quản trị -> Phân quyền TK để bấm Duyệt, phân quyền và gửi email kích hoạt cho người dùng."
      });
      mailToAdminOk = true;
    } catch (mailErr1) {
      mailErrTxt += String(mailErr1);
    }
    if (emailLow && emailLow.indexOf("@") > 0) {
      try {
        MailApp.sendEmail({
          to: emailLow,
          subject: "[06/TD NHCSXH] Đã tiếp nhận đăng ký online — Đang chờ Quản trị viên duyệt",
          body: "Chào " + (acc.fullName || emailLow) + ",\n\n"
            + "Hệ thống App Quản lý Mẫu 06/TD (PGD NHCSXH Điện Biên Đông) đã tiếp nhận yêu cầu đăng ký tài khoản online của bạn:\n"
            + "- Email đăng nhập: " + emailLow + "\n"
            + "- Phạm vi đề xuất: " + ((acc.allowedXaCodes || []).join(", ")) + " / " + ((acc.allowedDgdNames || []).join(", ")) + " / " + ((acc.allowedHdts || []).join(", ")) + "\n\n"
            + "Hiện tại tài khoản đang ở trạng thái CHỜ QUẢN TRỊ VIÊN (" + adm + ") xác nhận duyệt và phân quyền.\n"
            + "Ngay sau khi Quản trị viên duyệt, hệ thống sẽ gửi email kích hoạt về hộp thư này để bạn đăng nhập vào App."
        });
        mailToUserOk = true;
      } catch (mailErr2) {
        mailErrTxt += " | " + String(mailErr2);
      }
    }
    return { status: "ok", version: "v23", count: list.length, mailToAdminOk: mailToAdminOk, mailToUserOk: mailToUserOk, mailError: mailErrTxt };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function saveSigAccountsServer(accounts, notifyApprovedAccount, adminEmail) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    PropertiesService.getScriptProperties().setProperty("SIG_ACCOUNTS_JSON", JSON.stringify(accounts || []));
    clearSigAccountsServerCache();
    syncSigAccountsToSheet(accounts || []);
    if (notifyApprovedAccount && notifyApprovedAccount.email) {
      try {
        MailApp.sendEmail({
          to: notifyApprovedAccount.email,
          subject: "[06/TD NHCSXH] Tài khoản chụp chữ ký của bạn đã được duyệt!",
          body: "Chào " + (notifyApprovedAccount.fullName || "") + ",\n\n"
            + "Quản trị viên (" + (adminEmail || "anhtoanvbsp@gmail.com") + ") đã xác nhận duyệt và phân quyền tài khoản chụp & upload chữ ký cho bạn.\n"
            + "- Email đăng nhập: " + notifyApprovedAccount.email + "\n"
            + "- Phạm vi được phân quyền: " + (notifyApprovedAccount.scopeText || "") + "\n\n"
            + "Bạn có thể đăng nhập trên điện thoại để chụp ảnh chữ ký khách hàng đối chiếu với chữ ký gốc ngay bây giờ."
        });
      } catch (mailErr) {}
    }
    return { status: "ok", version: "v18", count: (accounts || []).length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- v19: NHẮN TIN NỘI BỘ & GỬI CHỮ KÝ CHO HỘI ĐOÀN THỂ ---
function clearChatMessagesServerCache() {
  try { CacheService.getScriptCache().remove("HTNV_CHAT_CACHE_V1"); } catch (e) {}
}

function loadChatMessagesServer() {
  try {
    var cached = CacheService.getScriptCache().get("HTNV_CHAT_CACHE_V1");
    if (cached) {
      var arr = JSON.parse(cached);
      if (Array.isArray(arr)) return arr;
    }
  } catch (ce) {}
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty("INTERNAL_CHAT_JSON");
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        try { if (raw.length < 90000) CacheService.getScriptCache().put("HTNV_CHAT_CACHE_V1", raw, 30); } catch (pe) {}
        return parsed;
      }
    } catch (e) {}
  }
  return [];
}

function loadChatReadMapServer() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty("INTERNAL_CHAT_READ_MAP_JSON");
  if (raw) {
    try {
      var obj = JSON.parse(raw);
      if (obj && typeof obj === "object") return obj;
    } catch (e) {}
  }
  return {};
}

function markChatReadServer(userKey, msgIds) {
  var uKey = String(userKey || "").trim().toLowerCase();
  if (!uKey || !Array.isArray(msgIds) || msgIds.length === 0) {
    return { status: "ok", updated: 0 };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);
    var map = loadChatReadMapServer();
    var existing = Array.isArray(map[uKey]) ? map[uKey] : [];
    var setObj = {};
    for (var i = 0; i < existing.length; i++) setObj[String(existing[i])] = true;
    var added = 0;
    for (var j = 0; j < msgIds.length; j++) {
      var idStr = String(msgIds[j] || "").trim();
      if (idStr && !setObj[idStr]) {
        setObj[idStr] = true;
        existing.push(idStr);
        added++;
      }
    }
    // Chỉ giữ các ID tin nhắn còn tồn tại (tối đa 120 ID/tài khoản) để không vượt giới hạn PropertiesService
    var activeMsgs = loadChatMessagesServer();
    if (activeMsgs.length > 0) {
      var activeIdMap = {};
      for (var k = 0; k < activeMsgs.length; k++) {
        if (activeMsgs[k] && activeMsgs[k].id) activeIdMap[String(activeMsgs[k].id)] = true;
      }
      var pruned = [];
      for (var m = 0; m < existing.length; m++) {
        if (activeIdMap[existing[m]]) pruned.push(existing[m]);
      }
      existing = pruned;
    }
    if (existing.length > 120) existing = existing.slice(existing.length - 120);
    map[uKey] = existing;
    PropertiesService.getScriptProperties().setProperty("INTERNAL_CHAT_READ_MAP_JSON", JSON.stringify(map));
    return { status: "ok", userKey: uKey, added: added, totalRead: existing.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function appendChatMessageServer(msg) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    if (!msg || !msg.id) return { status: "error", message: "Thiếu dữ liệu tin nhắn" };
    var list = loadChatMessagesServer();
    var exists = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === msg.id) { exists = true; break; }
    }
    if (!exists) {
      msg.pendingOffline = false;
      list.push(msg);
      if (list.length > 100) list = list.slice(list.length - 100);
      PropertiesService.getScriptProperties().setProperty("INTERNAL_CHAT_JSON", JSON.stringify(list));
      clearChatMessagesServerCache();
      try {
        var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
        var sh = ss.getSheetByName("TIN_NHAN_NOI_BO");
        if (!sh) {
          sh = ss.insertSheet("TIN_NHAN_NOI_BO");
          sh.getRange(1, 1, 1, 7).setValues([["Thời gian", "Chế độ", "Người gửi", "Gửi tới", "Nội dung", "KH đính kèm CK", "ID"]]);
        }
        var khInfo = msg.sigAttachment ? (msg.sigAttachment.ten_kh + " (" + (msg.sigAttachment.soku || "") + ")") : "";
        sh.appendRow([msg.createdAt || new Date().toISOString(), msg.mode || "public", msg.senderName || msg.senderKey || "", msg.targetLabel || msg.targetValue || "", msg.text || "", khInfo, msg.id]);
      } catch (shErr) {}
    }
    return { status: "ok", version: "v19", count: list.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- v20: ĐỔI MẬT KHẨU QUẢN TRỊ & GỬI EMAIL KHÔI PHỤC MẬT KHẨU ---
function computeAdminPassHashServer(raw) {
  var s = "NHCSXH_ADMIN_06TD::" + String(raw || "");
  var h = 5381;
  for (var i = 0; i < s.length; i++) {
    h = (((h << 5) + h) ^ s.charCodeAt(i)) >>> 0;
  }
  return "ah2_" + h.toString(16);
}

function getCurrentAdminPasswordServer() {
  var props = PropertiesService.getScriptProperties();
  return props.getProperty("ADMIN_PASSWORD_CUSTOM") || String.fromCharCode(49, 50, 51, 52);
}

function getAdminPassHashServer() {
  var props = PropertiesService.getScriptProperties();
  var storedHash = props.getProperty("ADMIN_PASSWORD_HASH");
  if (storedHash) return storedHash;
  return computeAdminPassHashServer(getCurrentAdminPasswordServer());
}

function saveAdminPasswordServer(oldHash, newPassword, newHash, adminEmail) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var curPass = getCurrentAdminPasswordServer();
    var curHash = computeAdminPassHashServer(curPass);
    if (oldHash && oldHash !== curHash && oldHash !== getAdminPassHashServer()) {
      return { status: "error", message: "Mật khẩu hiện tại không đúng" };
    }
    if (!newPassword || String(newPassword).length < 4) {
      return { status: "error", message: "Mật khẩu mới quá ngắn" };
    }
    var props = PropertiesService.getScriptProperties();
    props.setProperty("ADMIN_PASSWORD_CUSTOM", String(newPassword));
    props.setProperty("ADMIN_PASSWORD_HASH", String(newHash || computeAdminPassHashServer(newPassword)));
    var targetEmail = adminEmail || "anhtoanvbsp@gmail.com";
    try {
      MailApp.sendEmail({
        to: targetEmail,
        subject: "[06/TD NHCSXH] Xác nhận đã đổi mật khẩu Người Quản Trị",
        body: "Chào Quản trị viên,\n\nMật khẩu Người Quản Trị của phần mềm Quản lý Mẫu 06/TD vừa được thay đổi thành công lúc " + new Date().toLocaleString("vi-VN") + ".\n- Mật khẩu mới: " + String(newPassword) + "\n\nVui lòng bảo mật email này."
      });
    } catch (mailErr) {}
    return { status: "ok", version: "v20" };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function sendAdminPasswordRecoveryServer(adminEmail) {
  try {
    var targetEmail = "anhtoanvbsp@gmail.com";
    if (adminEmail && String(adminEmail).indexOf("@") > 0) {
      targetEmail = String(adminEmail).trim();
    }
    var currentPass = getCurrentAdminPasswordServer();
    MailApp.sendEmail({
      to: targetEmail,
      subject: "[06/TD NHCSXH] Khôi phục mật khẩu Người Quản Trị",
      body: "Chào Quản trị viên,\n\nHệ thống nhận được yêu cầu lấy lại mật khẩu Người Quản Trị cho phần mềm Quản lý Mẫu 06/TD (PGD Điện Biên Đông).\n\n- Mật khẩu Quản trị hiện tại của bạn là: " + currentPass + "\n\nNếu không phải bạn yêu cầu, vui lòng đăng nhập và đổi mật khẩu mới ngay trong mục Quản trị."
    });
    return { status: "ok", version: "v20", sentTo: targetEmail };
  } catch (err) {
    return { status: "error", message: "Lỗi gửi email: " + String(err) };
  }
}

// --- v22: CHỌN HÀM NÀY TRÊN APPS SCRIPT VÀ BẤM ▶ CHẠY (RUN) 1 LẦN ĐỂ CẤP QUYỀN GỬI GMAIL ---
function capQuyenGuiEmail() {
  var admin = "anhtoanvbsp@gmail.com";
  // Không cần quyền Drive — ảnh chữ ký lưu trực tiếp vào tab KHO_ANH_CHU_KY trong Google Sheet!
  MailApp.sendEmail({
    to: admin,
    subject: "[06/TD NHCSXH] Đã cấp quyền gửi Email kích hoạt thành công (v22)",
    body: "Chúc mừng! Google Apps Script của bạn đã được cấp quyền MailApp thành công. Từ giờ App 06/TD có thể gửi email kích hoạt tài khoản và khôi phục mật khẩu tự động."
  });
  Logger.log("OK! Remaining daily mail quota: " + MailApp.getRemainingDailyQuota());
}

// --- v21/v22: GỬI EMAIL KÍCH HOẠT TÀI KHOẢN QUA JSONP (TRẢ KẾT QUẢ THẬT) ---
function sendActivationEmailServer(toEmail, fullName, username, scopeText, adminEmail) {
  try {
    var target = String(toEmail || "").trim();
    if (!target || target.indexOf("@") < 1) {
      return { status: "error", message: "Địa chỉ email nhận không hợp lệ: " + target };
    }
    var subj = "[06/TD NHCSXH] Tài khoản App Quản lý 06/TD của bạn đã được kích hoạt";
    var body = "Chào " + (fullName || target) + ",\n\n"
      + "Quản trị viên (" + (adminEmail || "anhtoanvbsp@gmail.com") + ") đã duyệt và kích hoạt tài khoản sử dụng App Quản lý Mẫu 06/TD cho bạn.\n"
      + "- Tên đăng nhập: " + (username || target) + "\n"
      + "- Email: " + target + "\n"
      + "- Phạm vi phân quyền: " + (scopeText || "Theo địa bàn được giao") + "\n\n"
      + "Bạn hãy mở App trên điện thoại -> bấm Đăng nhập để sử dụng ngay.";
    MailApp.sendEmail({ to: target, subject: subj, body: body });
    return { status: "ok", version: "v21", sentTo: target };
  } catch (err) {
    return { status: "error", message: "Lỗi MailApp: " + String(err) };
  }
}

// --- v30: LƯU & TẢI ẢNH CHỮ KÝ (JPG/PDF) TRỰC TIẾP TRONG GOOGLE SHEET (TAB KHO_ANH_CHU_KY — KHÔNG CẦN QUYỀN DRIVEAPP!) ---
var SIG_SHEET_NAME = "KHO_ANH_CHU_KY";
var SIG_ASSET_INDEX_PROP = "SIG_ASSET_INDEX_JSON";
var SIG_CELL_PART_LEN = 45000;
var SIG_ASSET_CHUNK_SIZE = 40000;

function getOrCreateSigAssetSheetServer() {
  var ss = SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
  var sh = ss.getSheetByName(SIG_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SIG_SHEET_NAME);
    sh.getRange(1, 1, 1, 18).setValues([[
      "assetId", "assetType", "rawKey", "slot", "fileName", "stamp", "updatedAt", "totalParts",
      "p0", "p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9"
    ]]);
  }
  return sh;
}

function loadSigAssetIndexServer() {
  var raw = PropertiesService.getScriptProperties().getProperty(SIG_ASSET_INDEX_PROP);
  if (raw) {
    try { return JSON.parse(raw); } catch (e) {}
  }
  return {};
}

function saveSigAssetToDriveServer(parsed) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var assetId = String(parsed.assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var dataUrl = String(parsed.dataUrl || "");
    if (!assetId || !dataUrl) return { status: "error", message: "Thiếu assetId hoặc dataUrl" };

    var sh = getOrCreateSigAssetSheetServer();
    var parts = [];
    for (var i = 0; i < dataUrl.length && parts.length < 10; i += SIG_CELL_PART_LEN) {
      parts.push(dataUrl.substring(i, i + SIG_CELL_PART_LEN));
    }
    var nowIso = new Date().toISOString();
    var rowVals = [
      assetId,
      parsed.assetType || "borrower_sig",
      parsed.rawKey || "",
      parsed.slot || "actual",
      parsed.fileName || "signature.jpg",
      String(parsed.stamp || ""),
      nowIso,
      parts.length
    ];
    for (var k = 0; k < 10; k++) {
      rowVals.push(parts[k] || "");
    }

    var lastRow = sh.getLastRow();
    var targetRow = -1;
    if (lastRow >= 2) {
      var idCol = sh.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var r = 0; r < idCol.length; r++) {
        if (String(idCol[r][0] || "") === assetId) {
          targetRow = r + 2;
          break;
        }
      }
    }
    if (targetRow === -1) {
      targetRow = Math.max(2, lastRow + 1);
    }
    sh.getRange(targetRow, 1, 1, 18).setValues([rowVals]);

    var idx = loadSigAssetIndexServer();
    idx[assetId] = {
      rowNum: targetRow,
      fileId: "sheet_row_" + targetRow,
      assetType: parsed.assetType || "borrower_sig",
      rawKey: parsed.rawKey || "",
      slot: parsed.slot || "actual",
      fileName: parsed.fileName || "signature.jpg",
      size: dataUrl.length,
      stamp: String(parsed.stamp || ""),
      updatedAt: nowIso
    };
    PropertiesService.getScriptProperties().setProperty(SIG_ASSET_INDEX_PROP, JSON.stringify(idx));
    PropertiesService.getScriptProperties().deleteProperty("LAST_SIG_UPLOAD_ERR");
    return { status: "ok", version: "v35", assetId: assetId, rowNum: targetRow };
  } catch (err) {
    try { PropertiesService.getScriptProperties().setProperty("LAST_SIG_UPLOAD_ERR", String(err)); } catch (e2) {}
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function getSigAssetChunkServer(assetId, chunkIdx) {
  try {
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var sh = getOrCreateSigAssetSheetServer();
    var lastRow = sh.getLastRow();
    if (lastRow < 2) return { status: "not_found" };
    var idCol = sh.getRange(2, 1, lastRow - 1, 1).getValues();
    var foundRow = -1;
    for (var r = 0; r < idCol.length; r++) {
      if (String(idCol[r][0] || "") === id) {
        foundRow = r + 2;
        break;
      }
    }
    if (foundRow === -1) return { status: "not_found" };
    var row = sh.getRange(foundRow, 1, 1, 18).getValues()[0];
    var totalParts = Math.min(10, Math.max(1, Number(row[7] || 1)));
    var content = "";
    for (var p = 0; p < totalParts; p++) {
      content += String(row[8 + p] || "");
    }
    if (!content) return { status: "not_found" };
    var totalChunks = Math.max(1, Math.ceil(content.length / SIG_ASSET_CHUNK_SIZE));
    var c = Math.max(0, Number(chunkIdx || 0));
    var start = c * SIG_ASSET_CHUNK_SIZE;
    return {
      status: "ok",
      version: "v35",
      chunk: c,
      totalChunks: totalChunks,
      data: content.substring(start, start + SIG_ASSET_CHUNK_SIZE)
    };
  } catch (err) {
    return { status: "error", message: String(err) };
  }
}

function deleteSigAssetFromDriveServer(assetId) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var sh = getOrCreateSigAssetSheetServer();
    var lastRow = sh.getLastRow();
    if (lastRow >= 2) {
      var idCol = sh.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var r = idCol.length - 1; r >= 0; r--) {
        if (String(idCol[r][0] || "") === id) {
          sh.deleteRow(r + 2);
          break;
        }
      }
    }
    var idx = loadSigAssetIndexServer();
    delete idx[id];
    PropertiesService.getScriptProperties().setProperty(SIG_ASSET_INDEX_PROP, JSON.stringify(idx));
    return { status: "ok", version: "v35", deleted: id };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- v27: UPLOAD ẢNH CHỮ KÝ QUA JSONP CHIA MẢNH (KHÔNG BAO GIỜ BỊ CHẶN POST/CORS) ---
function checkSigAssetExistsServer(assetId, stamp) {
  var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  var idx = loadSigAssetIndexServer();
  var meta = idx[id];
  var exists = Boolean(meta && meta.fileId && (!stamp || String(meta.stamp || "") === String(stamp)));
  var lastErr = exists ? "" : (PropertiesService.getScriptProperties().getProperty("LAST_SIG_UPLOAD_ERR") || "");
  return { status: "ok", version: "v29", exists: exists, lastError: lastErr };
}

function putSigAssetChunkServer(assetId, chunkIdx, totalChunks, chunkData) {
  try {
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var cacheKey = "UP_" + id + "_" + String(chunkIdx);
    CacheService.getScriptCache().put(cacheKey, String(chunkData || ""), 600);
    return { status: "ok", version: "v27", c: Number(chunkIdx) };
  } catch (err) {
    return { status: "error", message: String(err) };
  }
}

function commitSigAssetChunksServer(assetId, assetType, rawKey, slot, fileName, totalChunks, isUrlSafe) {
  try {
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var total = Math.max(1, Number(totalChunks || 1));
    var cache = CacheService.getScriptCache();
    var parts = [];
    for (var i = 0; i < total; i++) {
      var piece = cache.get("UP_" + id + "_" + String(i));
      if (piece === null) {
        return { status: "error", message: "Thiếu mảnh ảnh " + (i + 1) + "/" + total };
      }
      parts.push(piece);
    }
    var joined = parts.join("");
    var fullDataUrl = joined;
    if (isUrlSafe === "1") {
      var std = joined.replace(/-/g, "+").replace(/_/g, "/");
      while (std.length % 4 !== 0) std += "=";
      fullDataUrl = "data:image/jpeg;base64," + std;
    }
    return saveSigAssetToDriveServer({
      assetId: id,
      assetType: assetType || "borrower_sig",
      rawKey: rawKey || "",
      slot: slot || "actual",
      fileName: fileName || "signature.jpg",
      stamp: String(new Date().getTime()),
      dataUrl: fullDataUrl
    });
  } catch (err) {
    return { status: "error", message: String(err) };
  }
}

function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  var cb = p.callback || "";

  if (p.api === "ping") {
    return outputJsonOrJsonp({ status: "ok", version: "v22", savedCount: countSavedTickKeys() }, cb);
  }

  if (p.api === "save_tick" && p.k) {
    var props = PropertiesService.getScriptProperties();
    var ktNum = p.kt === "1" ? 1 : 0;
    var val = JSON.stringify([ktNum, p.bg || "", p.gc || "", p.cb || "", p.hg || ""]);
    props.setProperty("T_" + p.k, val);
    clearStateObjectServerCache();
    if (p.sh && p.soku) {
      writeTickToGoogleSheet(p.sh, p.soku, ktNum, p.bg || "", p.gc || "", p.cb || "");
    }
    return outputJsonOrJsonp({ status: "ok", savedKey: p.k, savedCount: countSavedTickKeys() }, cb);
  }

  if (p.api === "save_batch" && p.items) {
    var propsB = PropertiesService.getScriptProperties();
    var mapToSet = {};
    try {
      var list = JSON.parse(p.items);
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (it && it.k) {
          var ktN = it.kt ? 1 : 0;
          mapToSet["T_" + it.k] = JSON.stringify([ktN, it.bg || "", it.gc || "", it.cb || ""]);
          if (it.sh && it.soku) {
            writeTickToGoogleSheet(it.sh, it.soku, ktN, it.bg || "", it.gc || "", it.cb || "");
          }
        }
      }
      if (Object.keys(mapToSet).length > 0) {
        propsB.setProperties(mapToSet, false);
      }
    } catch (errB) {}
    return outputJsonOrJsonp({ status: "ok", count: Object.keys(mapToSet).length, savedCount: countSavedTickKeys() }, cb);
  }

  if (p.api === "state") {
    return outputJsonOrJsonp(loadStateObject(), cb);
  }

  if (p.api === "extra_sheets") {
    return outputJsonOrJsonp(getExtraMonthSheetsObject(p.includeOld === "1"), cb);
  }

  if (p.api === "old_month_sheets") {
    return outputJsonOrJsonp(getOldMonthSheetsObject(p.sh || ""), cb);
  }

  if (p.api === "delete_sheet") {
    return outputJsonOrJsonp(deleteSheetByNameSafe(p.sh || "", p.token || ""), cb);
  }

  if (p.api === "sig_accounts") {
    return outputJsonOrJsonp({ status: "ok", version: "v18", accounts: loadSigAccountsServer() }, cb);
  }

  if (p.api === "register_sig_user" && p.acc) {
    return outputJsonOrJsonp(registerSigUserServer(p.acc, p.adminEmail || "anhtoanvbsp@gmail.com"), cb);
  }

  if (p.api === "chat_messages") {
    var reqUser = String(p.user || "").trim().toLowerCase();
    var readIdsOut = [];
    if (reqUser) {
      var rMap = loadChatReadMapServer();
      if (Array.isArray(rMap[reqUser])) readIdsOut = rMap[reqUser];
    }
    return outputJsonOrJsonp({ status: "ok", version: "v38", messages: loadChatMessagesServer(), readIds: readIdsOut }, cb);
  }

  if (p.api === "mark_chat_read") {
    var idsList = String(p.ids || "").split(",").filter(function(x) { return !!String(x || "").trim(); });
    return outputJsonOrJsonp(markChatReadServer(p.user || "", idsList), cb);
  }

  if (p.api === "admin_pass_hash") {
    return outputJsonOrJsonp({ status: "ok", version: "v20", hash: getAdminPassHashServer() }, cb);
  }

  if (p.api === "recover_admin_password") {
    return outputJsonOrJsonp(sendAdminPasswordRecoveryServer(p.adminEmail || "anhtoanvbsp@gmail.com"), cb);
  }

  if (p.api === "send_activation_email") {
    return outputJsonOrJsonp(sendActivationEmailServer(p.to || "", p.fullName || "", p.username || "", p.scopeText || "", p.adminEmail || "anhtoanvbsp@gmail.com"), cb);
  }

  if (p.api === "sig_asset_index") {
    return outputJsonOrJsonp({ status: "ok", version: "v24", index: loadSigAssetIndexServer() }, cb);
  }

  if (p.api === "sig_asset_get" && p.id) {
    return outputJsonOrJsonp(getSigAssetChunkServer(p.id, p.chunk || "0"), cb);
  }

  if (p.api === "sig_asset_exists" && p.id) {
    return outputJsonOrJsonp(checkSigAssetExistsServer(p.id, p.stamp || ""), cb);
  }

  if (p.api === "sig_asset_put_chunk" && p.id) {
    return outputJsonOrJsonp(putSigAssetChunkServer(p.id, p.c || "0", p.t || "1", p.d || ""), cb);
  }

  if (p.api === "sig_asset_commit" && p.id) {
    return outputJsonOrJsonp(commitSigAssetChunksServer(p.id, p.at || "borrower_sig", p.rk || "", p.sl || "actual", p.fn || "signature.jpg", p.t || "1", p.us || "0"), cb);
  }

  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Phần Mềm Quản Lý Mẫu 06/TD - PGD Điện Biên Đông")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    if (e && e.postData && e.postData.contents) {
      var parsed = JSON.parse(e.postData.contents);
      if (parsed && parsed.action === "syncFromOracle") {
        return ContentService.createTextOutput(JSON.stringify(syncFromOraclePayload(parsed)))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "deleteSheet") {
        return ContentService.createTextOutput(JSON.stringify(deleteSheetByNameSafe(parsed.sheetName, parsed.token)))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "registerSigUser") {
        return ContentService.createTextOutput(JSON.stringify(registerSigUserServer(JSON.stringify(parsed.account || {}), parsed.adminEmail || "anhtoanvbsp@gmail.com")))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "saveSigAccounts") {
        return ContentService.createTextOutput(JSON.stringify(saveSigAccountsServer(parsed.accounts || [], parsed.notifyApprovedAccount || null, parsed.adminEmail || "anhtoanvbsp@gmail.com")))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "sendChatMessage") {
        return ContentService.createTextOutput(JSON.stringify(appendChatMessageServer(parsed.message || null)))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "markChatRead") {
        return ContentService.createTextOutput(JSON.stringify(markChatReadServer(parsed.userKey || "", parsed.msgIds || [])))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "saveAdminPassword") {
        return ContentService.createTextOutput(JSON.stringify(saveAdminPasswordServer(parsed.oldHash || "", parsed.newPassword || "", parsed.newHash || "", parsed.adminEmail || "anhtoanvbsp@gmail.com")))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "uploadSigAsset") {
        return ContentService.createTextOutput(JSON.stringify(saveSigAssetToDriveServer(parsed)))
          .setMimeType(ContentService.MimeType.JSON);
      }
      if (parsed && parsed.action === "deleteSigAsset") {
        return ContentService.createTextOutput(JSON.stringify(deleteSigAssetFromDriveServer(parsed.assetId || "")))
          .setMimeType(ContentService.MimeType.JSON);
      }
      saveStateFromClient(e.postData.contents);
    }
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}

function saveSingleTickFromClient(key, kt, bg, gc, cb, sheetName, soku) {
  var props = PropertiesService.getScriptProperties();
  var ktNum = kt ? 1 : 0;
  props.setProperty("T_" + key, JSON.stringify([ktNum, bg || "", gc || "", cb || ""]));
  clearStateObjectServerCache();
  if (sheetName && soku) {
    writeTickToGoogleSheet(sheetName, soku, ktNum, bg || "", gc || "", cb || "");
  }
  return "OK";
}

function saveBatchTicksFromClient(itemsJsonStr) {
  var props = PropertiesService.getScriptProperties();
  var list = JSON.parse(itemsJsonStr || "[]");
  var mapToSet = {};
  for (var i = 0; i < list.length; i++) {
    var it = list[i];
    if (it && it.k) {
      mapToSet["T_" + it.k] = JSON.stringify([it.kt ? 1 : 0, it.bg || "", it.gc || "", it.cb || ""]);
      if (it.sh && it.soku) {
        writeTickToGoogleSheet(it.sh, it.soku, it.kt ? 1 : 0, it.bg || "", it.gc || "", it.cb || "");
      }
    }
  }
  if (Object.keys(mapToSet).length > 0) {
    props.setProperties(mapToSet, false);
  }
  return "OK";
}

function saveStateFromClient(jsonStr) {
  return "OK";
}

function clearStateObjectServerCache() {
  try { CacheService.getScriptCache().remove("HTNV_STATE_CACHE_V1"); } catch (e) {}
}

function loadStateObject() {
  try {
    var cached = CacheService.getScriptCache().get("HTNV_STATE_CACHE_V1");
    if (cached) {
      var parsed = JSON.parse(cached);
      if (parsed && parsed.status === "ok" && parsed.tinyTicks) return parsed;
    }
  } catch (ce) {}
  var resultObj = { status: "ok", version: "v17", tinyTicks: {} };
  try {
    var allProps = PropertiesService.getScriptProperties().getProperties();
    Object.keys(allProps).forEach(function(propKey) {
      if (propKey.indexOf("T_") === 0) {
        var realKey = propKey.substring(2);
        try {
          resultObj.tinyTicks[realKey] = JSON.parse(allProps[propKey]);
        } catch (eParse) {}
      }
    });
    try {
      var str = JSON.stringify(resultObj);
      if (str.length < 95000) CacheService.getScriptCache().put("HTNV_STATE_CACHE_V1", str, 60);
    } catch (pe) {}
  } catch (err2) {}
  return resultObj;
}

function loadStateForClient() {
  return JSON.stringify(loadStateObject());
}
