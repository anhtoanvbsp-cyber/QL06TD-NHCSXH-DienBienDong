// =========================================================================
// MÃ GOOGLE APPS SCRIPT (06TD_AppsScript_v36_MultiPGD.gs) — PHƯƠNG ÁN 1: ĐA PGD TOÀN CHI NHÁNH ĐIỆN BIÊN
// Hỗ trợ đồng thời TẤT CẢ 10 PGD (006301..006313) trên 1 Web App duy nhất:
//   - PGD Điện Biên Đông (006310): GIỮ NGUYÊN 100% Google Sheet gốc, tích T_..., KHO_ANH_CHU_KY,
//     chat INTERNAL_CHAT_JSON, tài khoản SIG_ACCOUNTS_JSON (KHÔNG MẤT 1 DÒNG DỮ LIỆU NÀO!)
//   - 9 PGD còn lại (006301, 006302, 006304, 006305, 006306, 006309, 006311, 006312, 006313):
//     + Tự động tạo Google Sheet riêng cho từng PGD khi đồng bộ lần đầu (lưu bản đồ ở PGD_SHEET_MAP_V1)
//     + Tách biệt hoàn toàn: Tích đã nhận (U_<maPGD>_T_...), Kho ảnh chữ ký (KHO_ANH_CHU_KY riêng +
//       SIG_ASSET_INDEX_<maPGD>), Nhắn tin nội bộ (INTERNAL_CHAT_<maPGD>), Cache riêng từng PGD
//     + Nhúng sẵn chuẩn 45 Xã/Phường & 129 Điểm giao dịch theo Nghị quyết 1661/NQ-UBTVQH15
//   - KHÔNG CẦN QUYỀN DRIVEAPP (chỉ cần SpreadsheetApp + MailApp + PropertiesService + CacheService)
// =========================================================================

var HTNV_SPREADSHEET_ID = "1_64muyijk9bCbxF6pAwnrK6ER1-5MNXIWOlthcxwGtk"; // Sheet gốc PGD Điện Biên Đông (006310)
var SHEET_ID = HTNV_SPREADSHEET_ID;
var HTNV_SYNC_TOKEN = "HTNV_06TD_2026";
var DEFAULT_UNIT_CODE = "006310";
var PGD_SHEET_MAP_PROP = "PGD_SHEET_MAP_V1";
var SCRIPT_VERSION = "v36_MultiPGD";

var DIEN_BIEN_06TD_UNITS = [
  { code: "006301", alias: "PGD_ML",      name: "PGD Mường Lay",        shortName: "Mường Lay" },
  { code: "006302", alias: "PGD_MC",      name: "PGD Mường Chà",        shortName: "Mường Chà" },
  { code: "006304", alias: "PGD_TG",      name: "PGD Tuần Giáo",        shortName: "Tuần Giáo" },
  { code: "006305", alias: "PGD_TC",      name: "PGD Tủa Chùa",         shortName: "Tủa Chùa" },
  { code: "006306", alias: "PGD_MA",      name: "PGD Mường Ảng",        shortName: "Mường Ảng" },
  { code: "006309", alias: "HOI_SO_TINH", name: "Hội sở CN Điện Biên",  shortName: "Hội sở CN ĐB" },
  { code: "006310", alias: "PGD_DBD",     name: "PGD Điện Biên Đông",   shortName: "Điện Biên Đông" },
  { code: "006311", alias: "PGD_DB",      name: "PGD Mường Thanh",      shortName: "Mường Thanh" },
  { code: "006312", alias: "PGD_NP",      name: "PGD Nậm Pồ",           shortName: "Nậm Pồ" },
  { code: "006313", alias: "PGD_MN",      name: "PGD Mường Nhé",        shortName: "Mường Nhé" }
];

var LEGACY_UNIT_ALIAS_MAP = {
  "PGD_ML": "006301", "006301": "006301",
  "PGD_MC": "006302", "006302": "006302",
  "PGD_TG": "006304", "006304": "006304",
  "PGD_TC": "006305", "006305": "006305",
  "PGD_MA": "006306", "006306": "006306",
  "HOI_SO_TINH": "006309", "HOI_SO": "006309", "HST": "006309", "006309": "006309",
  "PGD_DBD": "006310", "006310": "006310",
  "PGD_DB": "006311", "PGD_MT": "006311", "006311": "006311",
  "PGD_NP": "006312", "006312": "006312",
  "PGD_MN": "006313", "006313": "006313"
};

// Danh mục chuẩn 10 PGD / 45 Xã-Phường / 129 Điểm GD theo Nghị quyết 1661/NQ-UBTVQH15
// Riêng 006310 giữ nguyên 100% mã & tên ĐGD cũ để tương thích tuyệt đối với sổ 06/TD đang chạy
var DIEN_BIEN_06TD_HIERARCHIES = {
  "006301": [
    { xa_code: "I", xa_name: "Phường Mường Lay", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Lay Nưa" },
      { dgd_code: "B", dgd_name: "ĐGD Na Lay" },
      { dgd_code: "C", dgd_name: "ĐGD Sá Tổng" },
      { dgd_code: "D", dgd_name: "ĐGD Sông Đà" }
    ]}
  ],
  "006302": [
    { xa_code: "I", xa_name: "Xã Mường Pồn", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Mươn" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Pồn" }
    ]},
    { xa_code: "II", xa_name: "Xã Mường Tùng", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Huổi Lèng" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Tùng" }
    ]},
    { xa_code: "III", xa_name: "Xã Na Sang", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Ma Thì Hồ" },
      { dgd_code: "B", dgd_name: "ĐGD Na Sang" },
      { dgd_code: "C", dgd_name: "ĐGD Sa Lông" },
      { dgd_code: "D", dgd_name: "ĐGD TT Mường Chà" }
    ]},
    { xa_code: "IV", xa_name: "Xã Nậm Nèn", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Huổi Mí" },
      { dgd_code: "B", dgd_name: "ĐGD Nậm Nèn" }
    ]},
    { xa_code: "V", xa_name: "Xã Pa Ham", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Hừa Ngài" },
      { dgd_code: "B", dgd_name: "ĐGD Pa Ham" }
    ]}
  ],
  "006304": [
    { xa_code: "I", xa_name: "Xã Chiềng Sinh", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Chiềng Sinh" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Khong" },
      { dgd_code: "C", dgd_name: "ĐGD Mường Thín" },
      { dgd_code: "D", dgd_name: "ĐGD Nà Sáy" }
    ]},
    { xa_code: "II", xa_name: "Xã Mường Mùn", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mùn Chung" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Mùn" },
      { dgd_code: "C", dgd_name: "ĐGD Pú Xi" }
    ]},
    { xa_code: "III", xa_name: "Xã Pú Nhung", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Pú Nhung" },
      { dgd_code: "B", dgd_name: "ĐGD Rạng Đông" },
      { dgd_code: "C", dgd_name: "ĐGD Ta Ma" }
    ]},
    { xa_code: "IV", xa_name: "Xã Quài Tở", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Quài Tở" },
      { dgd_code: "B", dgd_name: "ĐGD Tênh Phông" },
      { dgd_code: "C", dgd_name: "ĐGD Tỏa Tình" }
    ]},
    { xa_code: "V", xa_name: "Xã Tuần Giáo", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Quài Cang" },
      { dgd_code: "B", dgd_name: "ĐGD Quài Nưa" },
      { dgd_code: "C", dgd_name: "ĐGD TT Tuần Giáo" }
    ]}
  ],
  "006305": [
    { xa_code: "I", xa_name: "Xã Sáng Nhè", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Đun" },
      { dgd_code: "B", dgd_name: "ĐGD Phình Sáng" },
      { dgd_code: "C", dgd_name: "ĐGD Xá Nhè" }
    ]},
    { xa_code: "II", xa_name: "Xã Sín Chải", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Lao Xả Phình" },
      { dgd_code: "B", dgd_name: "ĐGD Sín Chải" },
      { dgd_code: "C", dgd_name: "ĐGD Tả Sìn Thàng" }
    ]},
    { xa_code: "III", xa_name: "Xã Sính Phình", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Sính Phình" },
      { dgd_code: "B", dgd_name: "ĐGD Tả Phìn" },
      { dgd_code: "C", dgd_name: "ĐGD Trung Thu" }
    ]},
    { xa_code: "IV", xa_name: "Xã Tủa Chùa", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Báng" },
      { dgd_code: "B", dgd_name: "ĐGD Nà Tòng" },
      { dgd_code: "C", dgd_name: "ĐGD TT Tủa Chùa" }
    ]},
    { xa_code: "V", xa_name: "Xã Tủa Thàng", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Huổi Só" },
      { dgd_code: "B", dgd_name: "ĐGD Tủa Thàng" }
    ]}
  ],
  "006306": [
    { xa_code: "I", xa_name: "Xã Búng Lao", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Ẳng Tở" },
      { dgd_code: "B", dgd_name: "ĐGD Búng Lao" },
      { dgd_code: "C", dgd_name: "ĐGD Chiềng Đông" }
    ]},
    { xa_code: "II", xa_name: "Xã Mường Ảng", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Ẳng Cang" },
      { dgd_code: "B", dgd_name: "ĐGD Ẳng Nưa" },
      { dgd_code: "C", dgd_name: "ĐGD TT Mường Ảng" }
    ]},
    { xa_code: "III", xa_name: "Xã Mường Lạn", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Lạn" },
      { dgd_code: "B", dgd_name: "ĐGD Nặm Lịch" },
      { dgd_code: "C", dgd_name: "ĐGD Xuân Lao" }
    ]},
    { xa_code: "IV", xa_name: "Xã Nà Tấu", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Đăng" },
      { dgd_code: "B", dgd_name: "ĐGD Nà Tấu" },
      { dgd_code: "C", dgd_name: "ĐGD Ngối Cáy" }
    ]}
  ],
  "006309": [
    { xa_code: "I", xa_name: "Phường Điện Biên Phủ", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Him Lam" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Thanh" },
      { dgd_code: "C", dgd_name: "ĐGD Tân Thanh" },
      { dgd_code: "D", dgd_name: "ĐGD Thanh Bình" },
      { dgd_code: "E", dgd_name: "ĐGD Thanh Minh" },
      { dgd_code: "F", dgd_name: "ĐGD Thanh Trường" }
    ]},
    { xa_code: "II", xa_name: "Phường Mường Thanh", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Nam Thanh" },
      { dgd_code: "B", dgd_name: "ĐGD Noong Bua" },
      { dgd_code: "C", dgd_name: "ĐGD Thanh Xương" }
    ]},
    { xa_code: "III", xa_name: "Xã Mường Phăng", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Phăng" },
      { dgd_code: "B", dgd_name: "ĐGD Nà Nhạn" },
      { dgd_code: "C", dgd_name: "ĐGD Pá Khoang" }
    ]}
  ],
  "006310": [
    { xa_code: "I", xa_name: "Xã Mường Luân", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Chiềng Sơ" },
      { dgd_code: "B", dgd_name: "ĐGD Luân Giói" },
      { dgd_code: "C", dgd_name: "ĐGD Mường Luân" }
    ]},
    { xa_code: "II", xa_name: "Xã Na Son", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Keo Lôm" },
      { dgd_code: "B", dgd_name: "ĐGD Na Son 2" },
      { dgd_code: "C", dgd_name: "ĐGD Na Son" }
    ]},
    { xa_code: "III", xa_name: "Xã Phình Giàng", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Pú Hồng" },
      { dgd_code: "B", dgd_name: "ĐGD Phình Giàng" }
    ]},
    { xa_code: "IV", xa_name: "Xã Pu Nhi", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Nong U" },
      { dgd_code: "B", dgd_name: "ĐGD Pu Nhi" }
    ]},
    { xa_code: "V", xa_name: "Xã Tìa Dình", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Tìa Dình 2" },
      { dgd_code: "B", dgd_name: "ĐGD Tìa Dình" }
    ]},
    { xa_code: "VI", xa_name: "Xã Xa Dung", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Xa Dung 2" },
      { dgd_code: "B", dgd_name: "ĐGD Xa Dung" }
    ]}
  ],
  "006311": [
    { xa_code: "I", xa_name: "Xã Mường Nhà", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Mường Lói" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Nhà" },
      { dgd_code: "C", dgd_name: "ĐGD Phu Luông" }
    ]},
    { xa_code: "II", xa_name: "Xã Núa Ngam", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Hẹ Muông" },
      { dgd_code: "B", dgd_name: "ĐGD Na Tông" },
      { dgd_code: "C", dgd_name: "ĐGD Núa Ngam" }
    ]},
    { xa_code: "III", xa_name: "Xã Sam Mứn", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Na Ư" },
      { dgd_code: "B", dgd_name: "ĐGD Pom Lót" }
    ]},
    { xa_code: "IV", xa_name: "Xã Thanh An", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Noong Hẹt" },
      { dgd_code: "B", dgd_name: "ĐGD Sam Mứn" },
      { dgd_code: "C", dgd_name: "ĐGD Thanh An" }
    ]},
    { xa_code: "V", xa_name: "Xã Thanh Nưa", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Hua Thanh" },
      { dgd_code: "B", dgd_name: "ĐGD Thanh Chăn" },
      { dgd_code: "C", dgd_name: "ĐGD Thanh Hưng" },
      { dgd_code: "D", dgd_name: "ĐGD Thanh Luông" },
      { dgd_code: "E", dgd_name: "ĐGD Thanh Nưa" }
    ]},
    { xa_code: "VI", xa_name: "Xã Thanh Yên", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Noong Luống" },
      { dgd_code: "B", dgd_name: "ĐGD Pa Thơm" },
      { dgd_code: "C", dgd_name: "ĐGD Thanh Yên" }
    ]}
  ],
  "006312": [
    { xa_code: "I", xa_name: "Xã Chà Tở", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Chà Tở" },
      { dgd_code: "B", dgd_name: "ĐGD Nậm Khăn" }
    ]},
    { xa_code: "II", xa_name: "Xã Mường Chà", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Chà Cang" },
      { dgd_code: "B", dgd_name: "ĐGD Chà Nưa" },
      { dgd_code: "C", dgd_name: "ĐGD Nậm Tin" },
      { dgd_code: "D", dgd_name: "ĐGD Pa Tần" }
    ]},
    { xa_code: "III", xa_name: "Xã Nà Bủng", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Nà Bủng" },
      { dgd_code: "B", dgd_name: "ĐGD Vàng Đán" }
    ]},
    { xa_code: "IV", xa_name: "Xã Nà Hỳ", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Nà Hỳ" },
      { dgd_code: "B", dgd_name: "ĐGD Nà Khoa" },
      { dgd_code: "C", dgd_name: "ĐGD Nậm Chua" },
      { dgd_code: "D", dgd_name: "ĐGD Nậm Nhừ" }
    ]},
    { xa_code: "V", xa_name: "Xã Si Pa Phìn", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Phìn Hồ" },
      { dgd_code: "B", dgd_name: "ĐGD Si Pa Phìn" }
    ]}
  ],
  "006313": [
    { xa_code: "I", xa_name: "Xã Mường Nhé", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Chung Chải" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Nhé" },
      { dgd_code: "C", dgd_name: "ĐGD Nậm Vì" }
    ]},
    { xa_code: "II", xa_name: "Xã Mường Toong", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Huổi Lếch" },
      { dgd_code: "B", dgd_name: "ĐGD Mường Toong" }
    ]},
    { xa_code: "III", xa_name: "Xã Nậm Kè", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Nậm Kè" },
      { dgd_code: "B", dgd_name: "ĐGD Pá Mỳ" }
    ]},
    { xa_code: "IV", xa_name: "Xã Quảng Lâm", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Na Cô Sa" },
      { dgd_code: "B", dgd_name: "ĐGD Quảng Lâm" }
    ]},
    { xa_code: "V", xa_name: "Xã Sín Thầu", dgds: [
      { dgd_code: "A", dgd_name: "ĐGD Leng Su Sìn" },
      { dgd_code: "B", dgd_name: "ĐGD Sen Thượng" },
      { dgd_code: "C", dgd_name: "ĐGD Sín Thầu" }
    ]}
  ]
};

var HTNV_STANDARD_HIERARCHY = DIEN_BIEN_06TD_HIERARCHIES["006310"];

function normalizeUnitCode06(raw, fallbackToDefault) {
  var s = String(raw || "").trim().toUpperCase();
  if (!s) return (fallbackToDefault === false) ? "" : DEFAULT_UNIT_CODE;
  if (s === "*" || s === "ALL_PGD" || s === "ALL") {
    return (fallbackToDefault === false) ? "*" : DEFAULT_UNIT_CODE;
  }
  if (LEGACY_UNIT_ALIAS_MAP[s]) return LEGACY_UNIT_ALIAS_MAP[s];
  if (/^\d{6}$/.test(s) && DIEN_BIEN_06TD_HIERARCHIES[s]) return s;
  // Support partial 4-digit suffix or name match
  for (var i = 0; i < DIEN_BIEN_06TD_UNITS.length; i++) {
    var u = DIEN_BIEN_06TD_UNITS[i];
    if (s === u.code || s === u.alias) return u.code;
  }
  return (fallbackToDefault === false) ? "" : DEFAULT_UNIT_CODE;
}

function getUnitInfo06(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  for (var i = 0; i < DIEN_BIEN_06TD_UNITS.length; i++) {
    if (DIEN_BIEN_06TD_UNITS[i].code === uc) return DIEN_BIEN_06TD_UNITS[i];
  }
  return DIEN_BIEN_06TD_UNITS[6]; // 006310
}

function getHierarchyForUnitServer(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return DIEN_BIEN_06TD_HIERARCHIES[uc] || DIEN_BIEN_06TD_HIERARCHIES[DEFAULT_UNIT_CODE];
}

function isDefaultUnit06(unitCode) {
  return normalizeUnitCode06(unitCode, true) === DEFAULT_UNIT_CODE;
}

function getTickPrefixForUnit(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return (uc === DEFAULT_UNIT_CODE) ? "T_" : ("U_" + uc + "_T_");
}

function getUnitSheetMapServer() {
  var map = {};
  map[DEFAULT_UNIT_CODE] = HTNV_SPREADSHEET_ID;
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(PGD_SHEET_MAP_PROP);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        Object.keys(parsed).forEach(function(k) {
          var uc = normalizeUnitCode06(k, false);
          if (uc && uc !== "*" && uc !== DEFAULT_UNIT_CODE && parsed[k]) {
            map[uc] = String(parsed[k]).trim();
          }
        });
      }
    }
  } catch (e) {}
  return map;
}

function saveUnitSheetMapServer(map) {
  var clean = {};
  Object.keys(map || {}).forEach(function(k) {
    var uc = normalizeUnitCode06(k, false);
    if (uc && uc !== "*" && uc !== DEFAULT_UNIT_CODE && map[k]) {
      clean[uc] = String(map[k]).trim();
    }
  });
  PropertiesService.getScriptProperties().setProperty(PGD_SHEET_MAP_PROP, JSON.stringify(clean));
}

function getSpreadsheetForUnit(unitCode, createIfMissing) {
  var uc = normalizeUnitCode06(unitCode, true);
  if (uc === DEFAULT_UNIT_CODE) {
    return SpreadsheetApp.openById(HTNV_SPREADSHEET_ID);
  }
  var map = getUnitSheetMapServer();
  var sid = map[uc] || "";
  if (sid) {
    try {
      return SpreadsheetApp.openById(sid);
    } catch (openErr) {
      // Sheet ID invalid/deleted — fallback to create if requested
      sid = "";
    }
  }
  if (!createIfMissing) return null;

  var uInfo = getUnitInfo06(uc);
  var title = "THEO DÕI 06TD - " + uInfo.name + " (" + uc + ")";
  var newSs = SpreadsheetApp.create(title);
  map[uc] = newSs.getId();
  saveUnitSheetMapServer(map);
  return newSs;
}

function getUnitSheetsDirectoryServer() {
  var map = getUnitSheetMapServer();
  var out = [];
  for (var i = 0; i < DIEN_BIEN_06TD_UNITS.length; i++) {
    var u = DIEN_BIEN_06TD_UNITS[i];
    var sid = map[u.code] || "";
    out.push({
      code: u.code,
      alias: u.alias,
      name: u.name,
      spreadsheetId: sid,
      spreadsheetUrl: sid ? ("https://docs.google.com/spreadsheets/d/" + sid + "/edit") : "",
      initialized: Boolean(sid)
    });
  }
  return { status: "ok", version: SCRIPT_VERSION, units: out };
}

function setUnitSheetMappingServer(unitCode, spreadsheetId, token) {
  if (String(token || "") !== HTNV_SYNC_TOKEN) {
    return { status: "error", message: "Sai mã bảo mật đồng bộ." };
  }
  var uc = normalizeUnitCode06(unitCode, false);
  if (!uc || uc === "*") {
    return { status: "error", message: "Mã đơn vị PGD không hợp lệ." };
  }
  if (uc === DEFAULT_UNIT_CODE) {
    return { status: "error", message: "Không cho phép thay đổi Google Sheet gốc của PGD Điện Biên Đông (006310)." };
  }
  var sid = String(spreadsheetId || "").trim();
  if (!sid) {
    return { status: "error", message: "Thiếu Google Spreadsheet ID." };
  }
  // Extract ID if user pasted full URL
  var m = sid.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  if (m) sid = m[1];
  try {
    var ss = SpreadsheetApp.openById(sid);
    var map = getUnitSheetMapServer();
    map[uc] = ss.getId();
    saveUnitSheetMapServer(map);
    clearExtraSheetsServerCache(uc);
    return { status: "ok", unitCode: uc, spreadsheetId: ss.getId(), title: ss.getName() };
  } catch (err) {
    return { status: "error", message: "Không mở được Google Sheet ID này: " + String(err) };
  }
}

function outputJsonOrJsonp(obj, callbackName) {
  var jsonText = JSON.stringify(obj);
  if (callbackName && /^[a-zA-Z0-9_$.]+$/.test(callbackName)) {
    return ContentService.createTextOutput(callbackName + "(" + jsonText + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonText)
    .setMimeType(ContentService.MimeType.JSON);
}

function countSavedTickKeys(unitCode) {
  var prefix = getTickPrefixForUnit(unitCode);
  var allProps = PropertiesService.getScriptProperties().getProperties();
  var c = 0;
  Object.keys(allProps).forEach(function(k) {
    if (k.indexOf(prefix) === 0) c++;
  });
  return c;
}

function writeTickToGoogleSheet(unitCode, sheetName, soku, ktVal, bgDate, ghiChu, cbtdDate) {
  if (!sheetName || !soku) return;
  try {
    var ss = getSpreadsheetForUnit(unitCode, false);
    if (!ss) return;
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

function resolveHierarchyByNames(xaName, dgdName, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var hierarchy = getHierarchyForUnitServer(uc);
  var rawXa = String(xaName || "").trim();
  var rawDgd = String(dgdName || "").trim();
  var nXa = normalizeVnKey(rawXa);
  var nDgd = normalizeVnKey(rawDgd);
  var cleanDgd = nDgd.replace(/^(?:dgd|diem\s*gd|diem\s*giao\s*dich|tt\.?|thi\s*tran|phuong|xa)\s+/i, "").trim();
  var cleanXa = nXa.replace(/^(?:xa|phuong|thi\s*tran|tt\.?)\s+/i, "").trim();

  var foundXa = null;
  var foundDgd = null;

  // Pass 1: exact match on stripped ĐGD name (prevents "na son 2" matching "na son")
  if (cleanDgd) {
    for (var i = 0; i < hierarchy.length; i++) {
      var x1 = hierarchy[i];
      for (var j = 0; j < x1.dgds.length; j++) {
        var d1 = x1.dgds[j];
        var d1Clean = normalizeVnKey(d1.dgd_name).replace(/^(?:dgd|tt\.?|thi\s*tran|phuong|xa)\s+/i, "").trim();
        var d1RawClean = normalizeVnKey(d1.dgd_name).replace(/^dgd\s+/, "").trim();
        if (cleanDgd === d1Clean || cleanDgd === d1RawClean || nDgd === normalizeVnKey(d1.dgd_name)) {
          foundXa = x1;
          foundDgd = d1;
          break;
        }
      }
      if (foundDgd) break;
    }
  }

  // Pass 2: substring match on stripped ĐGD name (longer names checked first)
  if (!foundDgd && cleanDgd) {
    var bestLen = 0;
    for (var i2 = 0; i2 < hierarchy.length; i2++) {
      var x2 = hierarchy[i2];
      for (var j2 = 0; j2 < x2.dgds.length; j2++) {
        var d2 = x2.dgds[j2];
        var d2Clean = normalizeVnKey(d2.dgd_name).replace(/^dgd\s+/, "").trim();
        var d2Core = d2Clean.replace(/^(?:tt\.?|thi\s*tran)\s+/, "").trim();
        var matched = (cleanDgd.indexOf(d2Clean) >= 0 || d2Clean.indexOf(cleanDgd) >= 0 ||
                       (d2Core && (cleanDgd.indexOf(d2Core) >= 0 || d2Core.indexOf(cleanDgd) >= 0)));
        if (matched && d2Clean.length > bestLen) {
          bestLen = d2Clean.length;
          foundXa = x2;
          foundDgd = d2;
        }
      }
    }
  }

  // Pass 3: match Xã/Phường if ĐGD didn't match
  if (!foundXa && cleanXa) {
    for (var i3 = 0; i3 < hierarchy.length; i3++) {
      var x3 = hierarchy[i3];
      var x3Clean = normalizeVnKey(x3.xa_name).replace(/^(?:xa|phuong|thi\s*tran)\s+/i, "").trim();
      if (cleanXa === x3Clean || cleanXa.indexOf(x3Clean) >= 0 || x3Clean.indexOf(cleanXa) >= 0) {
        foundXa = x3;
        break;
      }
    }
  }

  if (!foundXa) foundXa = hierarchy[0];
  if (!foundDgd) {
    // Nếu ĐGD mới từ Oracle không khớp danh mục ở các PGD mới, giữ nguyên tên ĐGD gốc nếu có
    if (uc !== DEFAULT_UNIT_CODE && rawDgd) {
      var prefDgd = /^(?:đgd|điểm\s*gd)/i.test(rawDgd) ? rawDgd : ("ĐGD " + rawDgd);
      return {
        xa_code: foundXa.xa_code,
        xa_name: foundXa.xa_name,
        dgd_code: "Z",
        dgd_name: prefDgd
      };
    }
    foundDgd = foundXa.dgds[0];
  }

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

function parseMoneyVnServer06(displayVal, rawVal) {
  if (typeof rawVal === "number" && !isNaN(rawVal) && isFinite(rawVal)) {
    return Math.round(rawVal);
  }
  var s = String(displayVal == null ? "" : displayVal).trim();
  if (!s) return 0;
  // Loại bỏ dấu phân cách hàng nghìn (. hoặc , hoặc khoảng trắng), VD: "50.000.000" -> 50000000
  var digitsOnly = s.replace(/[^0-9-]/g, "");
  var n = Number(digitsOnly);
  return isNaN(n) ? 0 : Math.round(n);
}

function readSheetRowsForExtraApi(sh, unitCode) {
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  var lastCol = Math.max(sh.getLastColumn(), 16);
  var readCols = Math.min(lastCol, 16);
  var rng = sh.getRange(1, 1, lastRow, readCols);
  var values = rng.getDisplayValues();
  var rawMoneyCol = sh.getRange(1, 9, lastRow, 1).getValues();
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

    // Detect Xã / Phường header row (Unicode-safe regex)
    if (!colG && (/^(?:xã|phường|thị\s*trấn)(?:\s|$)/i.test(colC) || (/^(I|II|III|IV|V|VI|VII|VIII|IX|X)$/i.test(colA) && colC))) {
      curXaName = colC;
      curDgdName = "";
      continue;
    }
    // Detect ĐGD header row
    if (!colG && (/^(đgd|điểm\s*gd|điểm\s*giao\s*dịch)(?:\s|$)/i.test(colC) || (/^[A-Z]$/i.test(colB) && colC))) {
      curDgdName = colC;
      continue;
    }

    // Data loan row: must have Mã món vay (col G)
    if (!colG || /^mã\s*món\s*vay$/i.test(colG) || /^tổng/i.test(colC)) continue;

    var moneyNum = parseMoneyVnServer06(row[8], rawMoneyCol[r] ? rawMoneyCol[r][0] : null);
    var ktRaw = String(row[12] || "").trim().toLowerCase();
    var ktFlag = (ktRaw === "đã nhận" || ktRaw === "da nhan" || ktRaw === "1" || ktRaw === "true" || ktRaw === "x") ? 1 : 0;

    var hRow = resolveHierarchyByNames(curXaName, colC || curDgdName, unitCode);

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

var CACHE_CHUNK_LEN_06 = 85000;
var MAX_CACHE_CHUNKS_06 = 25;

function getRevisionProp06(kind, unitCode) {
  try {
    var key = (kind === "ACC") ? "HTNV_SIG_ACC_REV_V1" : ("REV_" + kind + "_" + normalizeUnitCode06(unitCode, true));
    var v = PropertiesService.getScriptProperties().getProperty(key);
    if (!v) {
      v = String(Date.now());
      PropertiesService.getScriptProperties().setProperty(key, v);
    }
    return String(v);
  } catch (e) {
    return "";
  }
}

function bumpRevisionProp06(kind, unitCode) {
  var v = String(Date.now()) + "_" + Math.floor(Math.random() * 1000);
  try {
    var key = (kind === "ACC") ? "HTNV_SIG_ACC_REV_V1" : ("REV_" + kind + "_" + normalizeUnitCode06(unitCode, true));
    PropertiesService.getScriptProperties().setProperty(key, v);
  } catch (e) {}
  return v;
}

function putChunkedCacheJson06(baseKey, obj, ttlSec) {
  try {
    var s = JSON.stringify(obj);
    if (!s) return false;
    var cache = CacheService.getScriptCache();
    if (s.length <= CACHE_CHUNK_LEN_06) {
      cache.put(baseKey, s, ttlSec || 180);
      return true;
    }
    var n = Math.ceil(s.length / CACHE_CHUNK_LEN_06);
    if (n > MAX_CACHE_CHUNKS_06) return false;
    var map = {};
    map[baseKey + "_META"] = JSON.stringify({ n: n, len: s.length });
    for (var i = 0; i < n; i++) {
      map[baseKey + "_C" + i] = s.substring(i * CACHE_CHUNK_LEN_06, (i + 1) * CACHE_CHUNK_LEN_06);
    }
    cache.putAll(map, ttlSec || 180);
    return true;
  } catch (e) {
    return false;
  }
}

function getChunkedCacheJson06(baseKey) {
  try {
    var cache = CacheService.getScriptCache();
    var direct = cache.get(baseKey);
    if (direct) return JSON.parse(direct);
    var metaRaw = cache.get(baseKey + "_META");
    if (!metaRaw) return null;
    var meta = JSON.parse(metaRaw);
    if (!meta || !meta.n || meta.n > MAX_CACHE_CHUNKS_06) return null;
    var keys = [];
    for (var i = 0; i < meta.n; i++) keys.push(baseKey + "_C" + i);
    var partsMap = cache.getAll(keys);
    var full = "";
    for (var j = 0; j < meta.n; j++) {
      var part = partsMap[baseKey + "_C" + j];
      if (typeof part !== "string") return null;
      full += part;
    }
    return JSON.parse(full);
  } catch (e) {
    return null;
  }
}

function removeChunkedCache06(baseKey) {
  try {
    var cache = CacheService.getScriptCache();
    var keys = [baseKey, baseKey + "_META"];
    for (var i = 0; i < MAX_CACHE_CHUNKS_06; i++) keys.push(baseKey + "_C" + i);
    cache.removeAll(keys);
  } catch (e) {}
}

function clearExtraSheetsServerCache(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  bumpRevisionProp06("EXTRA", uc);
  removeChunkedCache06("HTNV_RECENT_SHEETS_V1_" + uc);
  removeChunkedCache06("HTNV_EXTRA_SHEETS_V2_" + uc);
  removeChunkedCache06("HTNV_EXTRA_SHEETS_V3_" + uc);
  removeChunkedCache06("HTNV_EXTRA_SHEETS_V4_" + uc);
  if (uc === DEFAULT_UNIT_CODE) {
    removeChunkedCache06("HTNV_EXTRA_SHEETS_V1");
    removeChunkedCache06("HTNV_OLD_PURPOSE_006310_V1");
  }
}

function getCachedOldPurposeMap006310(ss) {
  var pCacheKey = "HTNV_OLD_PURPOSE_006310_V1";
  var cachedMap = getChunkedCacheJson06(pCacheKey);
  if (cachedMap && typeof cachedMap === "object") return cachedMap;
  var purposeMap = {};
  try {
    var allSheets = ss.getSheets();
    for (var i = 0; i < allSheets.length; i++) {
      var sh = allSheets[i];
      var order = parseMonthOrderFromSheetName(sh.getName());
      if (order > 0 && order <= 202610 && sh.getLastRow() >= 2 && sh.getLastColumn() >= 16) {
        var oldVals = sh.getRange(2, 7, sh.getLastRow() - 1, 10).getDisplayValues();
        for (var o = 0; o < oldVals.length; o++) {
          var sokuOld = String(oldVals[o][0] || "").trim();
          var mdOld = String(oldVals[o][9] || "").trim();
          if (sokuOld && mdOld) purposeMap[sokuOld] = mdOld;
        }
      }
    }
    putChunkedCacheJson06(pCacheKey, purposeMap, 21600);
  } catch (e) {}
  return purposeMap;
}

function getExtraMonthSheetsObject(includeOld, unitCode, recentOnly) {
  var uc = normalizeUnitCode06(unitCode, true);
  var isFastRecent = (recentOnly === true);
  var cacheKey = isFastRecent ? ("HTNV_RECENT_SHEETS_V1_" + uc) : ("HTNV_EXTRA_SHEETS_V4_" + uc);
  var curRev = getRevisionProp06("EXTRA", uc);
  var cached = getChunkedCacheJson06(cacheKey);
  if (cached && cached.status === "ok" && Array.isArray(cached.sheets)) {
    cached.rev = curRev;
    return cached;
  }

  // Nếu yêu cầu fast=1 mà cache đầy đủ HTNV_EXTRA_SHEETS_V4_<uc> đã có sẵn trong RAM CacheService -> cắt ngay 2 sheet cuối trong <5ms (0 lần đọc Spreadsheet!)
  if (isFastRecent) {
    var fullCached = getChunkedCacheJson06("HTNV_EXTRA_SHEETS_V4_" + uc);
    if (fullCached && fullCached.status === "ok" && Array.isArray(fullCached.sheets) && fullCached.sheets.length > 0) {
      var sliceStart = Math.max(0, fullCached.sheets.length - 2);
      var fastFromFull = {
        status: "ok",
        version: SCRIPT_VERSION,
        unitCode: uc,
        rev: curRev,
        spreadsheetId: fullCached.spreadsheetId || "",
        sheets: fullCached.sheets.slice(sliceStart),
        purposeMap: {},
        hasMore: fullCached.sheets.length > 2
      };
      putChunkedCacheJson06(cacheKey, fastFromFull, 21600);
      return fastFromFull;
    }
  }

  var sheetsOut = [];
  var purposeMap = {};
  var spreadsheetId = "";
  var hasMoreSheets = false;
  try {
    var ss = getSpreadsheetForUnit(uc, false);
    if (!ss) {
      return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, rev: curRev, spreadsheetId: "", sheets: [], purposeMap: {}, hasMore: false };
    }
    spreadsheetId = ss.getId();
    var allSheets = ss.getSheets();
    var candidates = [];
    var isDefault = (uc === DEFAULT_UNIT_CODE);
    for (var i = 0; i < allSheets.length; i++) {
      var sh = allSheets[i];
      var name = sh.getName();
      var order = parseMonthOrderFromSheetName(name);
      // 006310 (PGD Điện Biên Đông): tải đầy đủ TẤT CẢ các sheet tháng lịch sử (order > 0)
      // 9 PGD còn lại: CHỈ kéo các sheet tháng từ Tháng 11/2026 (202611) trở đi
      if ((isDefault && order > 0) || (!isDefault && order >= 202611)) {
        candidates.push({ sh: sh, name: name, order: order });
      }
    }
    candidates.sort(function(a, b) { return a.order - b.order; });
    if (isFastRecent && candidates.length > 2) {
      hasMoreSheets = true;
      candidates = candidates.slice(candidates.length - 2);
    }
    for (var j = 0; j < candidates.length; j++) {
      var rows = readSheetRowsForExtraApi(candidates[j].sh, uc);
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
    return { status: "error", unitCode: uc, message: String(err), sheets: [], purposeMap: {}, hasMore: false };
  }
  var resultObj = {
    status: "ok",
    version: SCRIPT_VERSION,
    unitCode: uc,
    rev: curRev,
    spreadsheetId: spreadsheetId,
    sheets: sheetsOut,
    purposeMap: purposeMap,
    hasMore: hasMoreSheets
  };
  // Lưu CacheService tối đa 6 giờ (21600s); tự động xóa tức thì khi có đồng bộ mới hoặc tích mới
  putChunkedCacheJson06(cacheKey, resultObj, 21600);
  return resultObj;
}

function getOldMonthSheetsObject(targetSheetName, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var sheetsOut = [];
  var purposeMap = {};
  try {
    var ss = getSpreadsheetForUnit(uc, false);
    if (!ss) return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, sheets: [], purposeMap: {} };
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
      var rows = readSheetRowsForExtraApi(candidates[j].sh, uc);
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
    return { status: "error", unitCode: uc, message: String(err), sheets: [], purposeMap: {} };
  }
  return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, sheets: sheetsOut, purposeMap: purposeMap };
}

function getExtraMonthSheetsForClient(unitCode) {
  return JSON.stringify(getExtraMonthSheetsObject(false, unitCode));
}

function deleteSheetByNameSafe(sheetName, token, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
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
    var ss = getSpreadsheetForUnit(uc, false);
    if (!ss) return { status: "error", message: "PGD này chưa có Google Sheet dữ liệu." };
    var all = ss.getSheets();
    if (all.length <= 1) {
      return { status: "error", message: "Không thể xoá sheet cuối cùng trong file." };
    }
    var sh = ss.getSheetByName(target);
    if (!sh) {
      return { status: "error", message: "Không tìm thấy sheet: " + target };
    }
    ss.deleteSheet(sh);
    clearExtraSheetsServerCache(uc);
    return { status: "ok", unitCode: uc, deleted: target };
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

  // Xác định mã đơn vị PGD đồng bộ (ưu tiên payload.unitCode -> rows[0].ma_don_vi)
  var rawUnit = String(payload.unitCode || payload.unit || "").trim();
  if (!rawUnit && incomingRows[0] && incomingRows[0].ma_don_vi) {
    rawUnit = String(incomingRows[0].ma_don_vi).trim();
  }
  var unitCode = normalizeUnitCode06(rawUnit, false);
  if (!unitCode || unitCode === "*") {
    return {
      status: "error",
      message: "Từ chối đồng bộ 06/TD: thiếu mã đơn vị PGD hợp lệ (006301..006313). Không cho phép đồng bộ trộn toàn tỉnh."
    };
  }

  // Trừ PGD Điện Biên Đông (006310): tất cả 9 PGD còn lại CHỈ đồng bộ các món 06/TD từ Tháng 11/2026 trở đi
  if (unitCode !== DEFAULT_UNIT_CODE) {
    var sheetOrder = parseMonthOrderFromSheetName(sheetName);
    if (sheetOrder < 202611) {
      return {
        status: "error",
        message: "Từ chối đồng bộ 06/TD: Các PGD khác PGD Điện Biên Đông (006310) chỉ nhặt dữ liệu từ Tháng 11/2026 đến nay (sheet bị từ chối: " + sheetName + ")."
      };
    }
  }

  // Bảo vệ chống lẫn dữ liệu giữa các PGD: tất cả các dòng trong gói phải thuộc cùng 1 PGD
  for (var chk = 0; chk < incomingRows.length; chk++) {
    var rowUnitRaw = String((incomingRows[chk] && incomingRows[chk].ma_don_vi) || "").trim();
    if (rowUnitRaw) {
      var rowUnitNorm = normalizeUnitCode06(rowUnitRaw, false);
      if (rowUnitNorm && rowUnitNorm !== unitCode) {
        return {
          status: "error",
          message: "Từ chối đồng bộ 06/TD: phát hiện dữ liệu lẫn đơn vị (" + rowUnitRaw + " khác " + unitCode + ")."
        };
      }
    }
  }

  var uInfo = getUnitInfo06(unitCode);
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = getSpreadsheetForUnit(unitCode, true);
    var sh = ss.getSheetByName(sheetName);
    if (!sh) {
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

      // Nếu là file Google Sheet vừa tạo mới cho PGD mới, xoá sheet trống mặc định "Sheet1"/"Trang tính1"
      if (unitCode !== DEFAULT_UNIT_CODE) {
        try {
          var afterSheets = ss.getSheets();
          if (afterSheets.length > 1) {
            for (var ds = 0; ds < afterSheets.length; ds++) {
              var dn = afterSheets[ds].getName();
              if ((dn === "Sheet1" || dn === "Trang tính1") && afterSheets[ds].getLastRow() === 0) {
                ss.deleteSheet(afterSheets[ds]);
                break;
              }
            }
          }
        } catch (cleanErr) {}
      }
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
        var exRowIdx = existingMap[soku];
        var exPurpose = String((existingRowsData[exRowIdx - 2] && existingRowsData[exRowIdx - 2][15]) || "").trim();
        if (!exPurpose && purpose) {
          purposeUpdates.push({ row: exRowIdx, val: purpose });
        }
        continue;
      }

      var hInfo = resolveHierarchyByNames(item.xa_name || item.ten_xa || "", item.dgd_name || item.ten_dgd || "", unitCode);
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

    if ((purposeUpdates.length > 0 || toAppend.length > 0) && !String(sh.getRange(1, 16).getDisplayValue() || "").trim()) {
      sh.getRange(1, 16).setValue("Mục đích sử dụng vốn").setFontWeight("bold");
    }

    for (var u = 0; u < purposeUpdates.length; u++) {
      sh.getRange(purposeUpdates[u].row, 16).setValue(purposeUpdates[u].val);
    }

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
      clearExtraSheetsServerCache(unitCode);
    }

    return {
      status: "ok",
      version: SCRIPT_VERSION,
      unitCode: unitCode,
      unitName: uInfo.name,
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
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
    return { status: "error", unitCode: unitCode, message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- QUẢN LÝ TÀI KHOẢN CHỤP CHỮ KÝ & PHÂN QUYỀN ĐA PGD TOÀN CHI NHÁNH ---
function clearSigAccountsServerCache() {
  bumpRevisionProp06("ACC", DEFAULT_UNIT_CODE);
  try { CacheService.getScriptCache().remove("HTNV_SIG_ACC_CACHE_V2"); } catch (e) {}
  try { CacheService.getScriptCache().remove("HTNV_SIG_ACC_CACHE_V1"); } catch (e) {}
}

function normalizeSigAccountRecord(a) {
  if (!a || typeof a !== "object") return a;
  var rawPgd = String(a.pgdUnit || a.unitCode || "").trim();
  if (!rawPgd) {
    a.pgdUnit = DEFAULT_UNIT_CODE;
  } else if (rawPgd.toUpperCase() === "ALL_PGD" || rawPgd === "*") {
    a.pgdUnit = "*";
  } else {
    a.pgdUnit = normalizeUnitCode06(rawPgd, true);
  }
  return a;
}

function loadSigAccountsServer() {
  try {
    var cached = CacheService.getScriptCache().get("HTNV_SIG_ACC_CACHE_V2");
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
        for (var i = 0; i < parsed.length; i++) {
          normalizeSigAccountRecord(parsed[i]);
        }
        try {
          var normStr = JSON.stringify(parsed);
          if (normStr.length < 90000) CacheService.getScriptCache().put("HTNV_SIG_ACC_CACHE_V2", normStr, 60);
        } catch (pe) {}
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
    var header = ["Email", "Họ tên", "SĐT", "Đơn vị PGD", "Trạng thái", "Phạm vi Xã", "Phạm vi ĐGD", "Phạm vi Hội", "Ngày tạo", "Ngày duyệt"];
    var rows = [header];
    for (var i = 0; i < accounts.length; i++) {
      var a = normalizeSigAccountRecord(accounts[i]);
      var pgdLabel = (a.pgdUnit === "*" || a.pgdUnit === "ALL_PGD") ? "Toàn Chi nhánh (*)" : (a.pgdUnit + " - " + getUnitInfo06(a.pgdUnit).name);
      rows.push([
        a.email || a.username || "", a.fullName || "", a.phone || "", pgdLabel, a.status || "pending",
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
    var acc = normalizeSigAccountRecord(JSON.parse(accJson));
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
    var unitLabel = (acc.pgdUnit === "*") ? "Toàn Chi nhánh Điện Biên" : (getUnitInfo06(acc.pgdUnit).name + " (" + acc.pgdUnit + ")");
    var roleNameMap06 = {
      hoi: "🤝 Tổ chức Hội (chỉ xem 06/TD thuộc Xã / ĐGD / Hội quản lý)",
      cbtd: "🏦 Cán bộ tín dụng (CBTD)",
      kt: "📊 Kế toán / Kiểm soát",
      thuquy: "💰 Cán bộ thủ quỹ (Chỉ được xem)",
      lanhdao: "👑 Lãnh đạo đơn vị",
      admin_pgd: "🛡️ Quản trị PGD"
    };
    var regRoleLabel = roleNameMap06[acc.role] || acc.role || "cbtd";
    try {
      MailApp.sendEmail({
        to: adm,
        subject: "[06/TD NHCSXH] Yêu cầu duyệt tài khoản (" + unitLabel + "): " + (acc.fullName || emailLow),
        body: "Có yêu cầu đăng ký tài khoản online mới đang CHỜ DUYỆT:\n\n"
          + "- Đơn vị PGD: " + unitLabel + "\n"
          + "- Vai trò đăng ký: " + regRoleLabel + "\n"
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
            + "Hệ thống App Quản lý Mẫu 06/TD (" + unitLabel + " — NHCSXH Chi nhánh tỉnh Điện Biên) đã tiếp nhận yêu cầu đăng ký tài khoản online của bạn:\n"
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
    return { status: "ok", version: SCRIPT_VERSION, count: list.length, mailToAdminOk: mailToAdminOk, mailToUserOk: mailToUserOk, mailError: mailErrTxt };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

var SUPER_ADMIN_EMAIL_06 = "anhtoanvbsp@gmail.com";

function saveSigAccountsScopedForPgdAdminServer(incomingAccounts, pgdUnit, notifyApprovedAccount, actorLabel) {
  var targetUc = normalizeUnitCode06(pgdUnit, false);
  var existing = loadSigAccountsServer();
  var preserved = [];
  for (var i = 0; i < existing.length; i++) {
    var ex = normalizeSigAccountRecord(existing[i]);
    if (!ex) continue;
    var exPgd = (ex.pgdUnit === "*" || ex.pgdUnit === "ALL_PGD") ? "*" : normalizeUnitCode06(ex.pgdUnit, true);
    // Giữ nguyên tuyệt đối mọi tài khoản PGD khác, tài khoản Toàn CN (*) và mọi tài khoản Quản trị PGD (admin_pgd)
    if (exPgd !== targetUc || ex.role === "admin_pgd") {
      preserved.push(ex);
    }
  }
  var managed = [];
  var listIn = Array.isArray(incomingAccounts) ? incomingAccounts : [];
  for (var j = 0; j < listIn.length; j++) {
    var item = normalizeSigAccountRecord(listIn[j]);
    if (!item) continue;
    var itemPgd = (item.pgdUnit === "*" || item.pgdUnit === "ALL_PGD") ? "*" : normalizeUnitCode06(item.pgdUnit, true);
    // Quản trị PGD không thể tự phong/sửa quyền admin_pgd hoặc chạm sang PGD khác
    if (itemPgd !== targetUc || item.role === "admin_pgd") continue;
    managed.push(item);
  }
  var merged = managed.concat(preserved);
  return saveSigAccountsServer(merged, notifyApprovedAccount, actorLabel || targetUc);
}

function saveSigAccountsServer(accounts, notifyApprovedAccount, adminEmail) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var normList = (accounts || []).map(function(a) { return normalizeSigAccountRecord(a); });
    PropertiesService.getScriptProperties().setProperty("SIG_ACCOUNTS_JSON", JSON.stringify(normList));
    clearSigAccountsServerCache();
    syncSigAccountsToSheet(normList);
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
    return { status: "ok", version: SCRIPT_VERSION, count: normList.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- BĂM MẬT KHẨU & ĐỔI / QUÊN MẬT KHẨU NGƯỜI DÙNG 06/TD ---
function hashSigPasswordServer06(raw) {
  var s = "NHCSXH_DBD_06TD::" + String(raw || "");
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    if (typeof Math.imul === "function") {
      h = Math.imul(h, 16777619);
    } else {
      h = ((h & 0xffff) * 16777619) + ((((h >>> 16) * 16777619) & 0xffff) << 16);
    }
  }
  return "h_" + (h >>> 0).toString(16);
}

function maskEmailServer06(email) {
  var e = String(email || "").trim();
  var at = e.indexOf("@");
  if (at <= 1) return e;
  var head = e.substring(0, Math.min(2, at));
  return head + "***" + e.substring(at);
}

function maskPhoneServer06(phone) {
  var d = String(phone || "").replace(/[^0-9]/g, "");
  if (d.length < 6) return phone;
  return d.substring(0, 3) + "****" + d.substring(d.length - 3);
}

function generateTempPasswordServer06() {
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var out = "VB";
  for (var i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function changeSigUserPasswordServer(userKey, oldHash, newHash) {
  var uk = String(userKey || "").trim().toLowerCase();
  var oh = String(oldHash || "").trim();
  var nh = String(newHash || "").trim();
  if (!uk || !oh || !nh) {
    return { status: "error", message: "Thiếu thông tin xác thực để đổi mật khẩu." };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var list = loadSigAccountsServer();
    var foundIdx = -1;
    for (var i = 0; i < list.length; i++) {
      var a = normalizeSigAccountRecord(list[i]);
      if (!a) continue;
      if (String(a.username || "").trim().toLowerCase() === uk || String(a.email || "").trim().toLowerCase() === uk) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx < 0) {
      return { status: "error", message: "Không tìm thấy tài khoản trên hệ thống." };
    }
    var target = normalizeSigAccountRecord(list[foundIdx]);
    if (target.status !== "approved") {
      return { status: "error", message: "Tài khoản chưa được duyệt hoặc đang bị khóa." };
    }
    if (String(target.passwordHash || "") !== oh) {
      return { status: "error", message: "Mật khẩu hiện tại không chính xác!" };
    }
    target.passwordHash = nh;
    target.passwordChangedAt = new Date().toISOString();
    list[foundIdx] = target;
    PropertiesService.getScriptProperties().setProperty("SIG_ACCOUNTS_JSON", JSON.stringify(list));
    clearSigAccountsServerCache();
    syncSigAccountsToSheet(list);
    if (target.email && String(target.email).indexOf("@") > 0) {
      try {
        MailApp.sendEmail({
          to: String(target.email).trim(),
          subject: "[06/TD NHCSXH] Thông báo đổi mật khẩu thành công",
          body: "Chào " + (target.fullName || target.username) + ",\n\n"
            + "Mật khẩu đăng nhập App Quản lý Mẫu 06/TD của tài khoản (" + (target.username || target.email) + ") vừa được thay đổi thành công lúc " + new Date().toLocaleString("vi-VN") + ".\n\n"
            + "Nếu không phải bạn thực hiện, vui lòng liên hệ ngay Quản trị viên để khóa và cấp lại mật khẩu."
        });
      } catch (me) {}
    }
    return { status: "ok", version: SCRIPT_VERSION, message: "Đổi mật khẩu thành công!" };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function forgotSigUserPasswordServer(identifier, adminEmail) {
  var rawId = String(identifier || "").trim();
  var idLow = rawId.toLowerCase();
  var idDigits = rawId.replace(/[^0-9]/g, "");
  if (!rawId) {
    return { status: "error", message: "Vui lòng nhập Tên đăng nhập, Email hoặc Số điện thoại đã đăng ký!" };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var list = loadSigAccountsServer();
    var foundIdx = -1;
    for (var i = 0; i < list.length; i++) {
      var a = normalizeSigAccountRecord(list[i]);
      if (!a) continue;
      var uMatch = String(a.username || "").trim().toLowerCase() === idLow;
      var eMatch = String(a.email || "").trim().toLowerCase() === idLow;
      var pDigits = String(a.phone || "").replace(/[^0-9]/g, "");
      var pMatch = (idDigits.length >= 9 && pDigits.length >= 9 && pDigits.slice(-9) === idDigits.slice(-9));
      if (uMatch || eMatch || pMatch) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx < 0) {
      return { status: "error", message: "Không tìm thấy tài khoản khớp với Tên đăng nhập / Email / SĐT này!" };
    }
    var target = normalizeSigAccountRecord(list[foundIdx]);
    if (target.status === "pending") {
      return { status: "error", message: "Tài khoản của bạn đang CHỜ Quản trị viên duyệt, chưa kích hoạt." };
    }
    if (target.status === "locked") {
      return { status: "error", message: "Tài khoản đang bị KHÓA. Vui lòng liên hệ Quản trị viên hoặc Lãnh đạo PGD." };
    }
    var adm = String(adminEmail || SUPER_ADMIN_EMAIL_06).trim() || SUPER_ADMIN_EMAIL_06;
    var unitLabel = (target.pgdUnit === "*") ? "Toàn Chi nhánh Điện Biên" : (getUnitInfo06(target.pgdUnit).name + " (" + target.pgdUnit + ")");
    if (target.email && String(target.email).indexOf("@") > 0) {
      var tempPass = generateTempPasswordServer06();
      target.passwordHash = hashSigPasswordServer06(tempPass);
      target.passwordResetAt = new Date().toISOString();
      list[foundIdx] = target;
      PropertiesService.getScriptProperties().setProperty("SIG_ACCOUNTS_JSON", JSON.stringify(list));
      clearSigAccountsServerCache();
      syncSigAccountsToSheet(list);
      try {
        MailApp.sendEmail({
          to: String(target.email).trim(),
          subject: "[06/TD NHCSXH] Cấp lại mật khẩu tạm thời — App Quản lý Mẫu 06/TD",
          body: "Chào " + (target.fullName || target.username) + ",\n\n"
            + "Hệ thống App Quản lý Mẫu 06/TD (" + unitLabel + ") đã tiếp nhận yêu cầu Quên mật khẩu của bạn:\n"
            + "- Tên đăng nhập: " + (target.username || target.email) + "\n"
            + "- Mật khẩu tạm thời mới: " + tempPass + "\n\n"
            + "Vui lòng đăng nhập bằng mật khẩu tạm thời trên, sau đó bấm nút [🔑 Đổi MK] ở góc trên màn hình để đặt mật khẩu riêng bảo mật cho tài khoản."
        });
      } catch (me) {
        return { status: "error", message: "Không gửi được email cấp lại mật khẩu: " + String(me) };
      }
      return {
        status: "ok",
        mode: "email_sent",
        maskedEmail: maskEmailServer06(target.email),
        message: "Đã cấp mật khẩu tạm thời mới và gửi về email " + maskEmailServer06(target.email) + "!"
      };
    }
    // Tài khoản chưa có Email (chỉ có SĐT) -> báo về Quản trị viên để cấp lại & gửi qua SĐT/Zalo
    try {
      MailApp.sendEmail({
        to: adm,
        subject: "[06/TD NHCSXH] Yêu cầu cấp lại mật khẩu qua SĐT (" + unitLabel + ") — " + (target.fullName || target.username),
        body: "Cán bộ / Tổ chức Hội yêu cầu cấp lại mật khẩu (tài khoản chưa gắn Email, chỉ có SĐT):\n\n"
          + "- Họ tên: " + (target.fullName || "") + "\n"
          + "- Tên đăng nhập: " + (target.username || "") + "\n"
          + "- Số điện thoại: " + (target.phone || "Chưa có") + "\n"
          + "- Đơn vị: " + unitLabel + "\n\n"
          + "Vui lòng mở mục Quản trị -> Phân quyền TK -> Sửa mật khẩu mới và bấm [📱 Gửi SĐT/Zalo] để gửi về số điện thoại cho người dùng."
      });
    } catch (me2) {}
    return {
      status: "ok",
      mode: "phone_notify_admin",
      maskedPhone: maskPhoneServer06(target.phone || ""),
      adminEmail: adm,
      message: "Tài khoản của bạn chưa gắn Email nên hệ thống đã gửi yêu cầu tới Quản trị viên (" + adm + ") để cấp lại mật khẩu và gửi về số điện thoại " + maskPhoneServer06(target.phone || "") + " (SMS/Zalo)."
    };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- GÓI UPLOAD TRƯỚC CHỮ KÝ TẠI ĐIỂM GIAO DỊCH (CHỤP TRƯỚC -> HÔM SAU KẾ TOÁN GẮN MÃ MÓN VAY LÀM CHỮ KÝ GỐC) ---
function getPreSigPropKey06(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return "PRE_SIG_PACK_" + uc;
}

function loadPreSigPackServer(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var raw = PropertiesService.getScriptProperties().getProperty(getPreSigPropKey06(uc));
  if (!raw) return [];
  try {
    var arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function savePreSigPackServer(unitCode, list) {
  var uc = normalizeUnitCode06(unitCode, true);
  var trimmed = Array.isArray(list) ? list.slice(0, 400) : [];
  PropertiesService.getScriptProperties().setProperty(getPreSigPropKey06(uc), JSON.stringify(trimmed));
  return trimmed;
}

function addPreSigItemServer(unitCode, itemObj) {
  var uc = normalizeUnitCode06(unitCode, true);
  if (!itemObj || !itemObj.id || !itemObj.assetId) {
    return { status: "error", message: "Thiếu mã ảnh chữ ký upload trước." };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var list = loadPreSigPackServer(uc);
    var rec = {
      id: String(itemObj.id),
      assetId: String(itemObj.assetId),
      xaCode: String(itemObj.xaCode || ""),
      xaName: String(itemObj.xaName || ""),
      dgdName: String(itemObj.dgdName || ""),
      loanHint: String(itemObj.loanHint || "").trim(),
      customerHint: String(itemObj.customerHint || "").trim(),
      fileName: String(itemObj.fileName || "pre_sig.jpg"),
      uploadedBy: String(itemObj.uploadedBy || ""),
      uploadedByName: String(itemObj.uploadedByName || ""),
      uploadedAt: String(itemObj.uploadedAt || new Date().toISOString()),
      linkedSoku: "",
      linkedTenKh: "",
      linkedBy: "",
      linkedAt: ""
    };
    list.unshift(rec);
    savePreSigPackServer(uc, list);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, item: rec, total: list.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function linkPreSigItemServer(unitCode, itemId, soku, tenKh, actorName, authInfo) {
  var uc = normalizeUnitCode06(unitCode, true);
  if (!authInfo || authInfo.isAdmin || !authInfo.user || authInfo.user.role !== "kt") {
    return { status: "denied", message: "🔒 Chỉ Cán bộ Kế toán mới được quyền gắn chữ ký upload trước vào món giải ngân!" };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var list = loadPreSigPackServer(uc);
    var found = null;
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(itemId)) {
        list[i].linkedSoku = String(soku || "").trim();
        list[i].linkedTenKh = String(tenKh || "").trim();
        list[i].linkedBy = String(actorName || authInfo.user.fullName || authInfo.user.username || "Kế toán");
        list[i].linkedAt = new Date().toISOString();
        found = list[i];
        break;
      }
    }
    if (!found) return { status: "error", message: "Không tìm thấy ảnh chữ ký trong gói ĐGD." };
    savePreSigPackServer(uc, list);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, item: found };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function deletePreSigItemServer(unitCode, itemId, authInfo) {
  var uc = normalizeUnitCode06(unitCode, true);
  var isKtOrAdm = authInfo && (authInfo.isAdmin || (authInfo.user && (authInfo.user.role === "kt" || authInfo.user.role === "admin_pgd")));
  if (!isKtOrAdm) {
    return { status: "denied", message: "🔒 Chỉ Kế toán hoặc Quản trị mới được xóa ảnh trong gói Upload trước." };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var list = loadPreSigPackServer(uc);
    var next = list.filter(function(x) { return String(x.id) !== String(itemId); });
    savePreSigPackServer(uc, next);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, total: next.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- NHẬT KÝ LỊCH SỬ TÍCH NHẬN THEO MÃ USER (LƯU TRÊN GOOGLE SHEET LICH_SU_TICH_NHAN) ---
function appendAuditLogServer(unitCode, entry) {
  var uc = normalizeUnitCode06(unitCode, true);
  if (!entry || typeof entry !== "object") return { status: "error", message: "Thiếu dữ liệu nhật ký" };
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);
    var ss = getSpreadsheetForUnit(uc, false);
    if (!ss) return { status: "ok", skipped: true, unitCode: uc };
    var shName = "LICH_SU_TICH_NHAN";
    var sh = ss.getSheetByName(shName);
    if (!sh) {
      sh = ss.insertSheet(shName);
      sh.getRange(1, 1, 1, 13).setValues([[
        "Thời gian", "Ngày (YYYY-MM-DD)", "Tháng (YYYY-MM)", "Mã User", "Họ tên", "Vai trò",
        "Loại", "Tháng 06/TD", "Điểm GD", "Tên KH", "Mã món vay", "Số tiền", "Nội dung thao tác"
      ]]).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
      sh.setFrozenRows(1);
    }
    var now = new Date();
    var ts = String(entry.timestampStr || Utilities.formatDate(now, "Asia/Ho_Chi_Minh", "HH:mm:ss dd/MM/yyyy"));
    var dKey = String(entry.dateKey || Utilities.formatDate(now, "Asia/Ho_Chi_Minh", "yyyy-MM-dd"));
    var mKey = String(entry.monthKey || dKey.substring(0, 7));
    sh.appendRow([
      ts,
      dKey,
      mKey,
      String(entry.officerUser || ""),
      String(entry.officerName || ""),
      String(entry.officerRole || ""),
      String(entry.category || "edit"),
      String(entry.sheetName || ""),
      String(entry.dgdName || ""),
      String(entry.tenKh || ""),
      "'" + String(entry.soku || ""),
      Number(entry.soTien || 0),
      String(entry.description || "")
    ]);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function loadAuditLogsServer(unitCode, maxRows) {
  var uc = normalizeUnitCode06(unitCode, true);
  var limit = Math.min(Math.max(Number(maxRows || 600), 50), 1500);
  try {
    var ss = getSpreadsheetForUnit(uc, false);
    if (!ss) return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, logs: [] };
    var sh = ss.getSheetByName("LICH_SU_TICH_NHAN");
    if (!sh || sh.getLastRow() < 2) return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, logs: [] };
    var lastRow = sh.getLastRow();
    var startRow = Math.max(2, lastRow - limit + 1);
    var numRows = lastRow - startRow + 1;
    var vals = sh.getRange(startRow, 1, numRows, 13).getDisplayValues();
    var logs = [];
    for (var i = vals.length - 1; i >= 0; i--) {
      var r = vals[i];
      if (!r[0] && !r[3]) continue;
      logs.push({
        id: "cloud_" + (startRow + i),
        timestampStr: r[0] || "",
        dateKey: r[1] || "",
        monthKey: r[2] || "",
        officerUser: r[3] || "",
        officerName: r[4] || "",
        officerRole: r[5] || "",
        category: r[6] || "edit",
        sheetName: r[7] || "",
        dgdName: r[8] || "",
        tenKh: r[9] || "",
        soku: String(r[10] || "").replace(/^'/, ""),
        soTien: Number(String(r[11] || "0").replace(/[^0-9.-]/g, "")) || 0,
        description: r[12] || "",
        fromCloud: true
      });
    }
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, logs: logs };
  } catch (err) {
    return { status: "error", unitCode: uc, message: String(err), logs: [] };
  }
}

// --- NHẮN TIN NỘI BỘ TÁCH BIỆT THEO TỪNG PGD (006310 GIỮ NGUYÊN KEY CŨ) ---
function getChatPropKey(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return (uc === DEFAULT_UNIT_CODE) ? "INTERNAL_CHAT_JSON" : ("INTERNAL_CHAT_" + uc);
}

function getChatReadPropKey(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return (uc === DEFAULT_UNIT_CODE) ? "INTERNAL_CHAT_READ_MAP_JSON" : ("INTERNAL_CHAT_READ_" + uc);
}

function getChatCacheKey(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return "HTNV_CHAT_CACHE_V2_" + uc;
}

function clearChatMessagesServerCache(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  try {
    CacheService.getScriptCache().remove(getChatCacheKey(uc));
    if (uc === DEFAULT_UNIT_CODE) CacheService.getScriptCache().remove("HTNV_CHAT_CACHE_V1");
  } catch (e) {}
}

function loadChatMessagesServer(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  try {
    var cached = CacheService.getScriptCache().get(getChatCacheKey(uc));
    if (cached) {
      var arr = JSON.parse(cached);
      if (Array.isArray(arr)) return arr;
    }
  } catch (ce) {}
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(getChatPropKey(uc));
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        try { if (raw.length < 90000) CacheService.getScriptCache().put(getChatCacheKey(uc), raw, 30); } catch (pe) {}
        return parsed;
      }
    } catch (e) {}
  }
  return [];
}

function loadChatReadMapServer(unitCode) {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(getChatReadPropKey(unitCode));
  if (raw) {
    try {
      var obj = JSON.parse(raw);
      if (obj && typeof obj === "object") return obj;
    } catch (e) {}
  }
  return {};
}

function markChatReadServer(userKey, msgIds, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var uKey = String(userKey || "").trim().toLowerCase();
  if (!uKey || !Array.isArray(msgIds) || msgIds.length === 0) {
    return { status: "ok", updated: 0 };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);
    var map = loadChatReadMapServer(uc);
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
    var activeMsgs = loadChatMessagesServer(uc);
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
    PropertiesService.getScriptProperties().setProperty(getChatReadPropKey(uc), JSON.stringify(map));
    return { status: "ok", unitCode: uc, userKey: uKey, added: added, totalRead: existing.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function appendChatMessageServer(msg, unitCode) {
  var uc = normalizeUnitCode06(unitCode || (msg && msg.pgdUnit), true);
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    if (!msg || !msg.id) return { status: "error", message: "Thiếu dữ liệu tin nhắn" };
    msg.pgdUnit = uc;
    var list = loadChatMessagesServer(uc);
    var exists = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === msg.id) { exists = true; break; }
    }
    if (!exists) {
      msg.pendingOffline = false;
      list.push(msg);
      if (list.length > 100) list = list.slice(list.length - 100);
      PropertiesService.getScriptProperties().setProperty(getChatPropKey(uc), JSON.stringify(list));
      clearChatMessagesServerCache(uc);
      try {
        var ss = getSpreadsheetForUnit(uc, false);
        if (ss) {
          var sh = ss.getSheetByName("TIN_NHAN_NOI_BO");
          if (!sh) {
            sh = ss.insertSheet("TIN_NHAN_NOI_BO");
            sh.getRange(1, 1, 1, 7).setValues([["Thời gian", "Chế độ", "Người gửi", "Gửi tới", "Nội dung", "KH đính kèm CK", "ID"]]);
          }
          var khInfo = msg.sigAttachment ? (msg.sigAttachment.ten_kh + " (" + (msg.sigAttachment.soku || "") + ")") : "";
          sh.appendRow([msg.createdAt || new Date().toISOString(), msg.mode || "public", msg.senderName || msg.senderKey || "", msg.targetLabel || msg.targetValue || "", msg.text || "", khInfo, msg.id]);
        }
      } catch (shErr) {}
    }
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, count: list.length };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

// --- ĐỔI MẬT KHẨU QUẢN TRỊ & GỬI EMAIL KHÔI PHỤC MẬT KHẨU ---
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
    return { status: "ok", version: SCRIPT_VERSION };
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
      body: "Chào Quản trị viên,\n\nHệ thống nhận được yêu cầu lấy lại mật khẩu Người Quản Trị cho phần mềm Quản lý Mẫu 06/TD (NHCSXH Chi nhánh tỉnh Điện Biên).\n\n- Mật khẩu Quản trị hiện tại của bạn là: " + currentPass + "\n\nNếu không phải bạn yêu cầu, vui lòng đăng nhập và đổi mật khẩu mới ngay trong mục Quản trị."
    });
    return { status: "ok", version: SCRIPT_VERSION, sentTo: targetEmail };
  } catch (err) {
    return { status: "error", message: "Lỗi gửi email: " + String(err) };
  }
}

// CHỌN HÀM NÀY TRÊN APPS SCRIPT VÀ BẤM ▶ CHẠY (RUN) 1 LẦN ĐỂ CẤP QUYỀN GỬI GMAIL & TẠO SHEET ĐA PGD
function capQuyenGuiEmail() {
  var admin = "anhtoanvbsp@gmail.com";
  MailApp.sendEmail({
    to: admin,
    subject: "[06/TD NHCSXH] Đã cấp quyền gửi Email & quản lý Đa PGD thành công (" + SCRIPT_VERSION + ")",
    body: "Chúc mừng! Google Apps Script 06/TD Multi-PGD (" + SCRIPT_VERSION + ") đã được cấp quyền thành công cho toàn Chi nhánh Điện Biên."
  });
  Logger.log("OK! Remaining daily mail quota: " + MailApp.getRemainingDailyQuota());
}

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
    return { status: "ok", version: SCRIPT_VERSION, sentTo: target };
  } catch (err) {
    return { status: "error", message: "Lỗi MailApp: " + String(err) };
  }
}

// --- LƯU & TẢI ẢNH CHỮ KÝ (JPG/PDF) RIÊNG BIỆT THEO TỪNG PGD (TAB KHO_ANH_CHU_KY TRONG SHEET RIÊNG CỦA PGD) ---
var SIG_SHEET_NAME = "KHO_ANH_CHU_KY";
var SIG_CELL_PART_LEN = 45000;
var SIG_ASSET_CHUNK_SIZE = 40000;

function getSigAssetIndexPropKey(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  return (uc === DEFAULT_UNIT_CODE) ? "SIG_ASSET_INDEX_JSON" : ("SIG_ASSET_INDEX_" + uc);
}

function getOrCreateSigAssetSheetServer(unitCode, createIfMissing) {
  var ss = getSpreadsheetForUnit(unitCode, !!createIfMissing);
  if (!ss) return null;
  var sh = ss.getSheetByName(SIG_SHEET_NAME);
  if (!sh) {
    if (!createIfMissing) return null;
    sh = ss.insertSheet(SIG_SHEET_NAME);
    sh.getRange(1, 1, 1, 18).setValues([[
      "assetId", "assetType", "rawKey", "slot", "fileName", "stamp", "updatedAt", "totalParts",
      "p0", "p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9"
    ]]);
  }
  return sh;
}

function loadSigAssetIndexServer(unitCode) {
  var raw = PropertiesService.getScriptProperties().getProperty(getSigAssetIndexPropKey(unitCode));
  if (raw) {
    try { return JSON.parse(raw); } catch (e) {}
  }
  return {};
}

function getSigAssetCachePrefixServer(uc, assetId) {
  return "SIGC_" + uc + "_" + String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(-60);
}

function writeSigAssetToScriptCacheServer(uc, assetId, content) {
  try {
    if (!content || content.length > 480000) return;
    var cache = CacheService.getScriptCache();
    var prefix = getSigAssetCachePrefixServer(uc, assetId);
    var partLen = 90000;
    var parts = Math.ceil(content.length / partLen);
    var kv = {};
    kv[prefix + "_n"] = String(parts);
    for (var i = 0; i < parts; i++) {
      kv[prefix + "_" + i] = content.substring(i * partLen, (i + 1) * partLen);
    }
    cache.putAll(kv, 21600); // Cache 6 giờ trong RAM Apps Script
  } catch (e) {}
}

function readSigAssetFromScriptCacheServer(uc, assetId) {
  try {
    var cache = CacheService.getScriptCache();
    var prefix = getSigAssetCachePrefixServer(uc, assetId);
    var nStr = cache.get(prefix + "_n");
    if (!nStr) return "";
    var n = Number(nStr || 0);
    if (n <= 0 || n > 10) return "";
    var keys = [];
    for (var i = 0; i < n; i++) keys.push(prefix + "_" + i);
    var map = cache.getAll(keys);
    var out = "";
    for (var j = 0; j < n; j++) {
      var seg = map[keys[j]];
      if (!seg) return "";
      out += seg;
    }
    return out;
  } catch (e) {
    return "";
  }
}

function clearSigAssetScriptCacheServer(uc, assetId) {
  try {
    var cache = CacheService.getScriptCache();
    var prefix = getSigAssetCachePrefixServer(uc, assetId);
    var keys = [prefix + "_n"];
    for (var i = 0; i < 8; i++) keys.push(prefix + "_" + i);
    cache.removeAll(keys);
  } catch (e) {}
}

function saveSigAssetToDriveServer(parsed, unitCode) {
  var uc = normalizeUnitCode06(unitCode || (parsed && (parsed.unitCode || parsed.unit)), true);
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var assetId = String(parsed.assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var dataUrl = String(parsed.dataUrl || "");
    if (!assetId || !dataUrl) return { status: "error", message: "Thiếu assetId hoặc dataUrl" };

    var sh = getOrCreateSigAssetSheetServer(uc, true);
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

    var idx = loadSigAssetIndexServer(uc);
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
    PropertiesService.getScriptProperties().setProperty(getSigAssetIndexPropKey(uc), JSON.stringify(idx));
    PropertiesService.getScriptProperties().deleteProperty("LAST_SIG_UPLOAD_ERR");
    writeSigAssetToScriptCacheServer(uc, assetId, dataUrl);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, assetId: assetId, rowNum: targetRow };
  } catch (err) {
    try { PropertiesService.getScriptProperties().setProperty("LAST_SIG_UPLOAD_ERR", String(err)); } catch (e2) {}
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function getSigAssetChunkServer(assetId, chunkIdx, unitCode, returnFull) {
  var uc = normalizeUnitCode06(unitCode, true);
  try {
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var content = readSigAssetFromScriptCacheServer(uc, id);
    if (!content) {
      var sh = getOrCreateSigAssetSheetServer(uc, false);
      if (!sh) return { status: "not_found" };
      var lastRow = sh.getLastRow();
      if (lastRow < 2) return { status: "not_found" };

      var row = null;
      // Đọc thẳng theo rowNum trong SIG_ASSET_INDEX (nhanh hơn 5-10 lần so với quét cả cột A)
      try {
        var idx = loadSigAssetIndexServer(uc);
        var hintRow = idx && idx[id] ? Number(idx[id].rowNum || 0) : 0;
        if (hintRow >= 2 && hintRow <= lastRow) {
          var tryRow = sh.getRange(hintRow, 1, 1, 18).getValues()[0];
          if (String(tryRow[0] || "") === id) row = tryRow;
        }
      } catch (eHint) {}

      if (!row) {
        var idCol = sh.getRange(2, 1, lastRow - 1, 1).getValues();
        var foundRow = -1;
        for (var r = 0; r < idCol.length; r++) {
          if (String(idCol[r][0] || "") === id) {
            foundRow = r + 2;
            break;
          }
        }
        if (foundRow === -1) return { status: "not_found" };
        row = sh.getRange(foundRow, 1, 1, 18).getValues()[0];
      }

      var totalParts = Math.min(10, Math.max(1, Number(row[7] || 1)));
      content = "";
      for (var p = 0; p < totalParts; p++) {
        content += String(row[8 + p] || "");
      }
      if (!content) return { status: "not_found" };
      writeSigAssetToScriptCacheServer(uc, id, content);
    }

    if (String(returnFull || "") === "1" || returnFull === true) {
      return {
        status: "ok",
        version: SCRIPT_VERSION,
        unitCode: uc,
        full: true,
        chunk: 0,
        totalChunks: 1,
        data: content
      };
    }

    var totalChunks = Math.max(1, Math.ceil(content.length / SIG_ASSET_CHUNK_SIZE));
    var c = Math.max(0, Number(chunkIdx || 0));
    var start = c * SIG_ASSET_CHUNK_SIZE;
    return {
      status: "ok",
      version: SCRIPT_VERSION,
      unitCode: uc,
      chunk: c,
      totalChunks: totalChunks,
      data: content.substring(start, start + SIG_ASSET_CHUNK_SIZE)
    };
  } catch (err) {
    return { status: "error", message: String(err) };
  }
}

function deleteSigAssetFromDriveServer(assetId, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var sh = getOrCreateSigAssetSheetServer(uc, false);
    if (sh) {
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
    }
    var idx = loadSigAssetIndexServer(uc);
    delete idx[id];
    PropertiesService.getScriptProperties().setProperty(getSigAssetIndexPropKey(uc), JSON.stringify(idx));
    clearSigAssetScriptCacheServer(uc, id);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, deleted: id };
  } catch (err) {
    return { status: "error", message: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function checkSigAssetExistsServer(assetId, stamp, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  var idx = loadSigAssetIndexServer(uc);
  var meta = idx[id];
  var exists = Boolean(meta && meta.fileId && (!stamp || String(meta.stamp || "") === String(stamp)));
  var lastErr = exists ? "" : (PropertiesService.getScriptProperties().getProperty("LAST_SIG_UPLOAD_ERR") || "");
  return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, exists: exists, lastError: lastErr };
}

function putSigAssetChunkServer(assetId, chunkIdx, totalChunks, chunkData, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  try {
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var cacheKey = "UP_" + uc + "_" + id + "_" + String(chunkIdx);
    CacheService.getScriptCache().put(cacheKey, String(chunkData || ""), 600);
    return { status: "ok", version: SCRIPT_VERSION, unitCode: uc, c: Number(chunkIdx) };
  } catch (err) {
    return { status: "error", message: String(err) };
  }
}

function commitSigAssetChunksServer(assetId, assetType, rawKey, slot, fileName, totalChunks, isUrlSafe, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  try {
    var id = String(assetId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
    var total = Math.max(1, Number(totalChunks || 1));
    var cache = CacheService.getScriptCache();
    var parts = [];
    for (var i = 0; i < total; i++) {
      var piece = cache.get("UP_" + uc + "_" + id + "_" + String(i));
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
    }, uc);
  } catch (err) {
    return { status: "error", message: String(err) };
  }
}

function filterExtraPayloadForHoiUserServer(payload, authInfo) {
  if (!payload || payload.unchanged || !Array.isArray(payload.sheets)) return payload;
  if (!authInfo || authInfo.isAdmin || !authInfo.user || authInfo.user.role !== "hoi") return payload;
  var u = authInfo.user;
  var allowedXas = Array.isArray(u.allowedXaCodes) ? u.allowedXaCodes : [];
  var allowedDgds = Array.isArray(u.allowedDgdNames) ? u.allowedDgdNames : [];
  var allowedHdts = Array.isArray(u.allowedHdts) ? u.allowedHdts : [];
  var allXa = allowedXas.indexOf("ALL") >= 0;
  var allDgd = allowedDgds.indexOf("ALL") >= 0;
  var allHdt = allowedHdts.indexOf("ALL") >= 0;
  var normAllowedHdts = [];
  for (var h = 0; h < allowedHdts.length; h++) {
    normAllowedHdts.push(normalizeHdtServer(allowedHdts[h]));
  }
  var keptSoku = {};
  var filteredSheets = [];
  for (var s = 0; s < payload.sheets.length; s++) {
    var sh = payload.sheets[s];
    var srcRows = (sh && Array.isArray(sh.rows)) ? sh.rows : [];
    var keptRows = [];
    for (var r = 0; r < srcRows.length; r++) {
      var row = srcRows[r];
      if (!row) continue;
      var xaOk = (allowedXas.length > 0) && (allXa || allowedXas.indexOf(row[0]) >= 0);
      if (!xaOk) continue;
      var dgdOk = (allowedDgds.length > 0) && (allDgd || allowedDgds.indexOf(row[3]) >= 0);
      if (!dgdOk) continue;
      var hdtOk = (allowedHdts.length > 0) && (allHdt || normAllowedHdts.indexOf(normalizeHdtServer(row[11])) >= 0);
      if (!hdtOk) continue;
      keptRows.push(row);
      if (row[7]) keptSoku[row[7]] = true;
    }
    filteredSheets.push({ name: sh.name, order: sh.order, rows: keptRows });
  }
  var srcPurpose = payload.purposeMap || {};
  var filteredPurpose = {};
  Object.keys(keptSoku).forEach(function(k) {
    if (srcPurpose[k]) filteredPurpose[k] = srcPurpose[k];
  });
  return {
    status: payload.status,
    version: payload.version,
    unitCode: payload.unitCode,
    rev: payload.rev,
    spreadsheetId: payload.spreadsheetId || "",
    sheets: filteredSheets,
    purposeMap: filteredPurpose,
    hasMore: Boolean(payload.hasMore),
    hoiScoped: true
  };
}

// --- KIỂM SOÁT QUYỀN TRUY CẬP PGD DO QUẢN TRỊ VIÊN PHÂN (BẮT BUỘC ĐĂNG NHẬP) ---
function verifyUnitAccessServer(params, requestedUnit) {
  var uc = normalizeUnitCode06(requestedUnit, true);
  var p = params || {};
  var admh = String(p.admh || p.adminHash || "").trim();
  if (admh && admh === getAdminPassHashServer()) {
    return { ok: true, isAdmin: true, isSuperAdmin: true, unitCode: uc };
  }
  var au = String(p.au || p.authUser || "").trim().toLowerCase();
  var ah = String(p.ah || p.authHash || "").trim();
  if (au && ah) {
    var list = loadSigAccountsServer();
    for (var i = 0; i < list.length; i++) {
      var a = normalizeSigAccountRecord(list[i]);
      if (!a) continue;
      var uMatch = (String(a.username || "").trim().toLowerCase() === au) ||
                   (String(a.email || "").trim().toLowerCase() === au);
      if (!uMatch) continue;
      if (a.status !== "approved") {
        return { ok: false, status: "denied", message: "🔒 Tài khoản chưa được Quản trị viên duyệt hoặc đã bị khóa." };
      }
      if (String(a.passwordHash || "") !== ah) {
        return { ok: false, status: "denied", message: "🔒 Phiên đăng nhập hết hạn hoặc sai mật khẩu. Vui lòng đăng nhập lại." };
      }
      var accPgd = (a.pgdUnit === "*" || a.pgdUnit === "ALL_PGD") ? "*" : normalizeUnitCode06(a.pgdUnit, true);
      if (accPgd !== "*" && accPgd !== uc) {
        return {
          ok: false,
          status: "denied",
          message: "🔒 Tài khoản của bạn chỉ được Quản trị viên phân quyền xem " + getUnitInfo06(accPgd).name + " (" + accPgd + "), không có quyền xem " + getUnitInfo06(uc).name + " (" + uc + ")."
        };
      }
      var isPgdAdm = (a.role === "admin_pgd" && accPgd !== "*");
      return { ok: true, isAdmin: false, isSuperAdmin: false, isPgdAdmin: isPgdAdm, pgdUnit: accPgd, unitCode: uc, user: a };
    }
    return { ok: false, status: "denied", message: "🔒 Tài khoản không tồn tại hoặc đã bị Quản trị viên thu hồi quyền." };
  }
  // Không có thông tin xác thực: chặn tuyệt đối mọi PGD mới và mọi client v36 (strict=1)
  if (String(p.strict || "") === "1" || uc !== DEFAULT_UNIT_CODE) {
    return {
      ok: false,
      status: "denied",
      message: "🔒 Vui lòng đăng nhập tài khoản được Quản trị viên phân quyền để xem dữ liệu " + getUnitInfo06(uc).name + " (" + uc + ")."
    };
  }
  return { ok: true, isAdmin: false, legacy: true, unitCode: uc };
}

function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  var cb = p.callback || "";
  var uc = normalizeUnitCode06(p.unit || p.unitCode || "", true);

  if (p.api === "ping") {
    return outputJsonOrJsonp({
      status: "ok",
      version: SCRIPT_VERSION,
      multiPgd: true,
      unitCode: uc,
      unitName: getUnitInfo06(uc).name,
      bridge: "syncFromOracle",
      savedCount: countSavedTickKeys(uc)
    }, cb);
  }

  if (p.api === "unit_sheets") {
    var accChkUnits = verifyUnitAccessServer(p, uc);
    if (!accChkUnits.ok || !accChkUnits.isAdmin) {
      return outputJsonOrJsonp({ status: "denied", message: "🔒 Chỉ Quản trị viên mới được xem danh sách Google Sheet toàn Chi nhánh." }, cb);
    }
    return outputJsonOrJsonp(getUnitSheetsDirectoryServer(), cb);
  }

  if (p.api === "save_tick" && p.k) {
    var accChkTick = verifyUnitAccessServer(p, uc);
    if (!accChkTick.ok) return outputJsonOrJsonp(accChkTick, cb);
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var props = PropertiesService.getScriptProperties();
      var ktNum = (p.kt === "1" || p.kt === "true") ? 1 : 0;
      var svNum = Number(p.sv || 0) || 0;
      var tsNum = Number(p.ts || Date.now()) || Date.now();
      var fld = String(p.fld || "all").trim().toLowerCase();
      var prefix = getTickPrefixForUnit(uc);
      var cleanSoku = String(p.soku || String(p.k).replace(/^\d+_/, "")).trim();

      // Đọc bản ghi hiện có trên máy chủ (để gộp theo từng trường — 2 cán bộ tích KT & CBTD cùng lúc KHÔNG BAO GIỜ ghi đè nhau!)
      var existingArr = null;
      var existingTs = -1;
      if (cleanSoku) {
        var allP = props.getProperties();
        Object.keys(allP).forEach(function(existingK) {
          if (existingK.indexOf(prefix) === 0) {
            var tail = existingK.substring(prefix.length).replace(/^\d+_/, "").trim();
            if (tail === cleanSoku) {
              try {
                var parsedEx = JSON.parse(allP[existingK]);
                if (Array.isArray(parsedEx)) {
                  var exTs = Number(parsedEx[6] || 0);
                  if (!existingArr || exTs > existingTs || (exTs === existingTs && (parsedEx[0] === 1 || (parsedEx[3] && !existingArr[3])))) {
                    existingArr = parsedEx;
                    existingTs = exTs;
                  }
                }
              } catch (eParseEx) {}
              if (existingK !== (prefix + p.k)) {
                try { props.deleteProperty(existingK); } catch (eDel) {}
              }
            }
          }
        });
      }

      var finalKt = ktNum;
      var finalBg = p.bg || "";
      var finalGc = p.gc || "";
      var finalCb = p.cb || "";
      var finalHg = p.hg || "";
      var finalSv = svNum;

      if (existingArr) {
        var exKt = (existingArr[0] === 1 || existingArr[0] === true) ? 1 : 0;
        var exBg = String(existingArr[1] || "");
        var exGc = String(existingArr[2] || "");
        var exCb = String(existingArr[3] || "");
        var exHg = String(existingArr[4] || "");
        var exSv = Number(existingArr[5] || 0) || 0;

        if (fld === "ke_toan_nhan" || fld === "kt") {
          // Kế toán tích Đã nhận / Bỏ nhận -> GIỮ NGUYÊN CBTD nhận, Hội giao & Ghi chú mới nhất trên Cloud
          finalGc = (p.gc !== undefined && p.gc !== "") ? p.gc : exGc;
          finalCb = exCb || finalCb;
          finalHg = exHg || finalHg;
          finalSv = exSv || finalSv;
        } else if (fld === "cbtd_nhan" || fld === "cb" || fld === "hg") {
          // CBTD hoặc Hội ĐT tích -> GIỮ NGUYÊN Kế toán đã nhận, Ngày BG KT & Ghi chú mới nhất trên Cloud
          finalKt = exKt;
          finalBg = exBg || finalBg;
          finalGc = exGc;
          finalSv = exSv;
        } else if (fld === "ghi_chu" || fld === "gc") {
          // Sửa ghi chú -> GIỮ NGUYÊN trạng thái KT nhận, Ngày BG KT & CBTD nhận trên Cloud
          finalKt = exKt;
          finalBg = exBg || finalBg;
          finalCb = exCb || finalCb;
          finalHg = exHg || finalHg;
        } else if (fld === "signature" || fld === "sig") {
          // Hoàn thiện sai CK hoặc đánh dấu sai CK -> GIỮ NGUYÊN CBTD nhận & Hội giao trên Cloud
          finalKt = (ktNum === 1) ? 1 : exKt;
          finalBg = finalBg || exBg;
          finalCb = exCb || finalCb;
          finalHg = exHg || finalHg;
        }
      }

      var valArr = [finalKt, finalBg, finalGc, finalCb, finalHg, finalSv, tsNum];
      props.setProperty(prefix + p.k, JSON.stringify(valArr));
      clearStateServerCache(uc);
      var newStateRev = getRevisionProp06("STATE", uc);
      if (p.sh && p.soku) {
        writeTickToGoogleSheet(uc, p.sh, p.soku, finalKt, finalBg, finalGc, finalCb);
        // Không xoá HTNV_EXTRA_SHEETS cache khi tích lẻ vì client luôn overlay state.tinyTicks mới nhất lên trên,
        // giúp bootstrap&fast=1 giữ tốc độ đọc từ RAM cache (<500ms) cho mọi cán bộ mở trang web!
      }
      return outputJsonOrJsonp({
        status: "ok",
        version: SCRIPT_VERSION,
        unitCode: uc,
        rev: newStateRev,
        savedKey: p.k,
        savedVal: valArr,
        savedCount: countSavedTickKeys(uc)
      }, cb);
    } finally {
      lock.releaseLock();
    }
  }

  if (p.api === "save_batch" && p.d) {
    var accChkBatch = verifyUnitAccessServer(p, uc);
    if (!accChkBatch.ok) return outputJsonOrJsonp(accChkBatch, cb);
    var lockB = LockService.getScriptLock();
    lockB.waitLock(10000);
    try {
      var propsB = PropertiesService.getScriptProperties();
      var batch = JSON.parse(p.d);
      var prefixB = getTickPrefixForUnit(uc);
      Object.keys(batch).forEach(function(k) {
        propsB.setProperty(prefixB + k, JSON.stringify(batch[k]));
      });
      clearStateServerCache(uc);
      return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, savedCount: countSavedTickKeys(uc) }, cb);
    } catch (err) {
      return outputJsonOrJsonp({ status: "error", message: String(err) }, cb);
    } finally {
      lockB.releaseLock();
    }
  }

  if (p.api === "bootstrap") {
    var accChkBoot = verifyUnitAccessServer(p, uc);
    if (!accChkBoot.ok) return outputJsonOrJsonp(accChkBoot, cb);
    var curStateRev = getRevisionProp06("STATE", uc);
    var curExtraRev = getRevisionProp06("EXTRA", uc);
    var forceBoot = (p.force === "1");
    var isFastBoot = (p.fast === "1");
    var statePayload = (!forceBoot && p.stateRev && p.stateRev === curStateRev)
      ? { status: "ok", version: SCRIPT_VERSION, unitCode: uc, unchanged: true, rev: curStateRev }
      : loadStateObject(uc);
    var extraPayload = (!forceBoot && p.extraRev && p.extraRev === curExtraRev)
      ? { status: "ok", version: SCRIPT_VERSION, unitCode: uc, unchanged: true, rev: curExtraRev }
      : filterExtraPayloadForHoiUserServer(getExtraMonthSheetsObject(false, uc, isFastBoot), accChkBoot);
    var bootOut = {
      status: "ok",
      version: SCRIPT_VERSION,
      unitCode: uc,
      fast: isFastBoot,
      state: statePayload,
      extra: extraPayload
    };
    if (p.wantAccounts === "1") {
      var curAccRev = getRevisionProp06("ACC", DEFAULT_UNIT_CODE);
      bootOut.accountsRev = curAccRev;
      if (forceBoot || !p.accRev || p.accRev !== curAccRev) {
        bootOut.accounts = loadSigAccountsServer();
      } else {
        bootOut.accountsUnchanged = true;
      }
    }
    if (p.wantChat === "1") {
      var readMapB = loadChatReadMapServer(uc);
      var reqUserB = String(p.user || "").trim().toLowerCase();
      bootOut.chat = {
        messages: loadChatMessagesServer(uc),
        readIds: (reqUserB && Array.isArray(readMapB[reqUserB])) ? readMapB[reqUserB] : []
      };
    }
    return outputJsonOrJsonp(bootOut, cb);
  }

  if (p.api === "state") {
    var accChkState = verifyUnitAccessServer(p, uc);
    if (!accChkState.ok) return outputJsonOrJsonp(accChkState, cb);
    var sRevNow = getRevisionProp06("STATE", uc);
    if (p.force !== "1" && p.rev && p.rev === sRevNow) {
      return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, unchanged: true, rev: sRevNow }, cb);
    }
    return outputJsonOrJsonp(loadStateObject(uc), cb);
  }

  if (p.api === "extra_sheets") {
    var accChkExtra = verifyUnitAccessServer(p, uc);
    if (!accChkExtra.ok) return outputJsonOrJsonp(accChkExtra, cb);
    var eRevNow = getRevisionProp06("EXTRA", uc);
    if (p.includeOld !== "1" && p.force !== "1" && p.rev && p.rev === eRevNow) {
      return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, unchanged: true, rev: eRevNow }, cb);
    }
    return outputJsonOrJsonp(filterExtraPayloadForHoiUserServer(getExtraMonthSheetsObject(p.includeOld === "1", uc), accChkExtra), cb);
  }

  if (p.api === "old_month_sheets") {
    var accChkOld = verifyUnitAccessServer(p, uc);
    if (!accChkOld.ok) return outputJsonOrJsonp(accChkOld, cb);
    if (uc !== DEFAULT_UNIT_CODE) {
      return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, sheets: [], purposeMap: {} }, cb);
    }
    return outputJsonOrJsonp(filterExtraPayloadForHoiUserServer(getOldMonthSheetsObject(p.sh || "", uc), accChkOld), cb);
  }

  if (p.api === "delete_sheet") {
    return outputJsonOrJsonp(deleteSheetByNameSafe(p.sh || "", p.token || "", uc), cb);
  }

  if (p.api === "sig_accounts") {
    var curAccRevOnly = getRevisionProp06("ACC", DEFAULT_UNIT_CODE);
    if (p.force !== "1" && p.rev && p.rev === curAccRevOnly) {
      return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unchanged: true, rev: curAccRevOnly }, cb);
    }
    return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, rev: curAccRevOnly, accounts: loadSigAccountsServer() }, cb);
  }

  if (p.api === "register_sig_user" && p.acc) {
    return outputJsonOrJsonp(registerSigUserServer(p.acc, p.adminEmail || ""), cb);
  }

  if (p.api === "change_sig_user_password") {
    return outputJsonOrJsonp(changeSigUserPasswordServer(p.u || p.au || "", p.oh || "", p.nh || ""), cb);
  }

  if (p.api === "forgot_sig_user_password") {
    return outputJsonOrJsonp(forgotSigUserPasswordServer(p.id || "", p.adminEmail || ""), cb);
  }

  if (p.api === "audit_logs") {
    var accChkAud = verifyUnitAccessServer(p, uc);
    if (!accChkAud.ok) return outputJsonOrJsonp(accChkAud, cb);
    return outputJsonOrJsonp(loadAuditLogsServer(uc, p.limit || 600), cb);
  }

  if (p.api === "append_audit_log" && p.e) {
    var accChkAudAdd = verifyUnitAccessServer(p, uc);
    if (!accChkAudAdd.ok) return outputJsonOrJsonp(accChkAudAdd, cb);
    try {
      return outputJsonOrJsonp(appendAuditLogServer(uc, JSON.parse(p.e)), cb);
    } catch (eAud) {
      return outputJsonOrJsonp({ status: "error", message: String(eAud) }, cb);
    }
  }

  if (p.api === "pre_sig_list") {
    var accChkPreL = verifyUnitAccessServer(p, uc);
    if (!accChkPreL.ok) return outputJsonOrJsonp(accChkPreL, cb);
    return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, items: loadPreSigPackServer(uc) }, cb);
  }

  if (p.api === "pre_sig_add" && p.item) {
    var accChkPreA = verifyUnitAccessServer(p, uc);
    if (!accChkPreA.ok) return outputJsonOrJsonp(accChkPreA, cb);
    try {
      return outputJsonOrJsonp(addPreSigItemServer(uc, JSON.parse(p.item)), cb);
    } catch (ePreA) {
      return outputJsonOrJsonp({ status: "error", message: String(ePreA) }, cb);
    }
  }

  if (p.api === "pre_sig_link" && p.id && p.soku) {
    var accChkPreK = verifyUnitAccessServer(p, uc);
    if (!accChkPreK.ok) return outputJsonOrJsonp(accChkPreK, cb);
    return outputJsonOrJsonp(linkPreSigItemServer(uc, p.id, p.soku, p.tenKh || "", p.actor || "", accChkPreK), cb);
  }

  if (p.api === "pre_sig_delete" && p.id) {
    var accChkPreD = verifyUnitAccessServer(p, uc);
    if (!accChkPreD.ok) return outputJsonOrJsonp(accChkPreD, cb);
    return outputJsonOrJsonp(deletePreSigItemServer(uc, p.id, accChkPreD), cb);
  }

  if (p.api === "chat_messages") {
    var accChkChat = verifyUnitAccessServer(p, uc);
    if (!accChkChat.ok) return outputJsonOrJsonp(accChkChat, cb);
    var readMap = loadChatReadMapServer(uc);
    var reqUser = String(p.user || "").trim().toLowerCase();
    var userReadIds = (reqUser && Array.isArray(readMap[reqUser])) ? readMap[reqUser] : [];
    return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, messages: loadChatMessagesServer(uc), readIds: userReadIds }, cb);
  }

  if (p.api === "mark_chat_read") {
    var accChkRead = verifyUnitAccessServer(p, uc);
    if (!accChkRead.ok) return outputJsonOrJsonp(accChkRead, cb);
    var idsArr = String(p.ids || "").split(",").map(function(s) { return s.trim(); }).filter(function(s) { return s.length > 0; });
    return outputJsonOrJsonp(markChatReadServer(p.user || "", idsArr, uc), cb);
  }

  if (p.api === "admin_pass_hash") {
    return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, hash: getAdminPassHashServer() }, cb);
  }

  if (p.api === "recover_admin_password") {
    return outputJsonOrJsonp(sendAdminPasswordRecoveryServer(p.email || ""), cb);
  }

  if (p.api === "send_activation_email") {
    return outputJsonOrJsonp(sendActivationEmailServer(p.email || "", p.name || "", p.user || "", p.scope || "", p.adminEmail || ""), cb);
  }

  if (p.api === "sig_asset_index") {
    var accChkIdx = verifyUnitAccessServer(p, uc);
    if (!accChkIdx.ok) return outputJsonOrJsonp(accChkIdx, cb);
    return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc, index: loadSigAssetIndexServer(uc) }, cb);
  }

  if (p.api === "sig_asset_get" && p.id) {
    var accChkGet = verifyUnitAccessServer(p, uc);
    if (!accChkGet.ok) return outputJsonOrJsonp(accChkGet, cb);
    return outputJsonOrJsonp(getSigAssetChunkServer(p.id, p.chunk || 0, uc, p.full || "0"), cb);
  }

  if (p.api === "sig_asset_exists" && p.id) {
    var accChkEx = verifyUnitAccessServer(p, uc);
    if (!accChkEx.ok) return outputJsonOrJsonp(accChkEx, cb);
    return outputJsonOrJsonp(checkSigAssetExistsServer(p.id, p.stamp || "", uc), cb);
  }

  if (p.api === "sig_asset_put_chunk" && p.id) {
    var accChkPut = verifyUnitAccessServer(p, uc);
    if (!accChkPut.ok) return outputJsonOrJsonp(accChkPut, cb);
    return outputJsonOrJsonp(putSigAssetChunkServer(p.id, p.c || 0, p.t || 1, p.d || "", uc), cb);
  }

  if (p.api === "sig_asset_commit" && p.id) {
    var accChkCom = verifyUnitAccessServer(p, uc);
    if (!accChkCom.ok) return outputJsonOrJsonp(accChkCom, cb);
    return outputJsonOrJsonp(commitSigAssetChunksServer(p.id, p.at || "borrower_sig", p.rk || "", p.sl || "actual", p.fn || "signature.jpg", p.t || 1, p.us || "0", uc), cb);
  }

  try {
    return HtmlService.createHtmlOutputFromFile("Index")
      .setTitle("Phần Mềm Quản Lý Mẫu 06/TD & Chữ Ký — NHCSXH Chi nhánh tỉnh Điện Biên")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return outputJsonOrJsonp({
      status: "ok",
      version: SCRIPT_VERSION,
      multiPgd: true,
      message: "06TD Cloud Sync API Multi-PGD đang hoạt động! (" + countSavedTickKeys(DEFAULT_UNIT_CODE) + " mục PGD 006310 đã lưu)"
    }, cb);
  }
}

function doPost(e) {
  try {
    var body = e.postData ? e.postData.contents : "{}";
    var parsed = JSON.parse(body);
    var uc = normalizeUnitCode06(parsed.unitCode || parsed.unit || "", true);

    if (parsed && parsed.action === "syncFromOracle") {
      return outputJsonOrJsonp(syncFromOraclePayload(parsed), "");
    }
    if (parsed && parsed.action === "setUnitSheet") {
      return outputJsonOrJsonp(setUnitSheetMappingServer(parsed.unitCode || parsed.unit, parsed.spreadsheetId, parsed.token), "");
    }
    if (parsed && parsed.action === "deleteSheet") {
      return outputJsonOrJsonp(deleteSheetByNameSafe(parsed.sheetName, parsed.token, uc), "");
    }
    if (parsed && parsed.action === "registerSigUser") {
      return outputJsonOrJsonp(registerSigUserServer(JSON.stringify(parsed.account || {}), parsed.adminEmail || ""), "");
    }
    if (parsed && parsed.action === "saveSigAccounts") {
      if (String(parsed.strict || "") === "1") {
        var admChk = verifyUnitAccessServer(parsed, uc);
        if (!admChk.ok || (!admChk.isSuperAdmin && !admChk.isPgdAdmin)) {
          return outputJsonOrJsonp({ status: "denied", message: "🔒 Chỉ Quản trị tổng (anhtoanvbsp@gmail.com) hoặc Quản trị PGD mới được phân quyền tài khoản." }, "");
        }
        if (admChk.isPgdAdmin && !admChk.isSuperAdmin) {
          var actorName = (admChk.user && (admChk.user.email || admChk.user.username)) || admChk.pgdUnit;
          return outputJsonOrJsonp(saveSigAccountsScopedForPgdAdminServer(parsed.accounts || [], admChk.pgdUnit, parsed.notifyApprovedAccount || null, actorName), "");
        }
        // Super Admin: chỉ anhtoanvbsp@gmail.com mới được cấp vai trò admin_pgd
        var reqAdmEmail = String(parsed.adminEmail || SUPER_ADMIN_EMAIL_06).trim().toLowerCase();
        var incomingArr = Array.isArray(parsed.accounts) ? parsed.accounts : [];
        if (reqAdmEmail !== SUPER_ADMIN_EMAIL_06) {
          var existingAccs = loadSigAccountsServer();
          var existingPgdAdmins = {};
          for (var eIdx = 0; eIdx < existingAccs.length; eIdx++) {
            if (existingAccs[eIdx] && existingAccs[eIdx].role === "admin_pgd") {
              existingPgdAdmins[String(existingAccs[eIdx].id || "")] = true;
            }
          }
          for (var cIdx = 0; cIdx < incomingArr.length; cIdx++) {
            if (incomingArr[cIdx] && incomingArr[cIdx].role === "admin_pgd" && !existingPgdAdmins[String(incomingArr[cIdx].id || "")]) {
              return outputJsonOrJsonp({ status: "denied", message: "🔒 Chỉ tài khoản quản trị tổng anhtoanvbsp@gmail.com mới được phép cấp quyền Quản trị PGD!" }, "");
            }
          }
        }
      }
      return outputJsonOrJsonp(saveSigAccountsServer(parsed.accounts || [], parsed.notifyApprovedAccount || null, parsed.adminEmail || ""), "");
    }
    if (parsed && parsed.action === "sendChatMessage") {
      var chatPostChk = verifyUnitAccessServer(parsed, uc);
      if (!chatPostChk.ok) return outputJsonOrJsonp(chatPostChk, "");
      return outputJsonOrJsonp(appendChatMessageServer(parsed.message || {}, uc), "");
    }
    if (parsed && parsed.action === "markChatRead") {
      var readPostChk = verifyUnitAccessServer(parsed, uc);
      if (!readPostChk.ok) return outputJsonOrJsonp(readPostChk, "");
      return outputJsonOrJsonp(markChatReadServer(parsed.userKey || "", parsed.msgIds || [], uc), "");
    }
    if (parsed && parsed.action === "saveAdminPassword") {
      return outputJsonOrJsonp(saveAdminPasswordServer(parsed.oldHash || "", parsed.newPassword || "", parsed.newHash || "", parsed.adminEmail || ""), "");
    }
    if (parsed && parsed.action === "uploadSigAsset") {
      var upPostChk = verifyUnitAccessServer(parsed, uc);
      if (!upPostChk.ok) return outputJsonOrJsonp(upPostChk, "");
      return outputJsonOrJsonp(saveSigAssetToDriveServer(parsed, uc), "");
    }
    if (parsed && parsed.action === "deleteSigAsset") {
      var delPostChk = verifyUnitAccessServer(parsed, uc);
      if (!delPostChk.ok) return outputJsonOrJsonp(delPostChk, "");
      return outputJsonOrJsonp(deleteSigAssetFromDriveServer(parsed.assetId || "", uc), "");
    }
    if (parsed && parsed.tinyTicks) {
      var tickPostChk = verifyUnitAccessServer(parsed, uc);
      if (!tickPostChk.ok) return outputJsonOrJsonp(tickPostChk, "");
      var lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        var props = PropertiesService.getScriptProperties();
        var prefix = getTickPrefixForUnit(uc);
        Object.keys(parsed.tinyTicks).forEach(function(k) {
          props.setProperty(prefix + k, JSON.stringify(parsed.tinyTicks[k]));
        });
        clearStateServerCache(uc);
      } finally {
        lock.releaseLock();
      }
    }
    return outputJsonOrJsonp({ status: "ok", version: SCRIPT_VERSION, unitCode: uc }, "");
  } catch (err) {
    return outputJsonOrJsonp({ status: "error", message: String(err) }, "");
  }
}

function clearStateServerCache(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  bumpRevisionProp06("STATE", uc);
  removeChunkedCache06("HTNV_STATE_CACHE_V2_" + uc);
  removeChunkedCache06("HTNV_STATE_CACHE_V3_" + uc);
  if (uc === DEFAULT_UNIT_CODE) removeChunkedCache06("HTNV_STATE_CACHE_V1");
}

function loadStateObject(unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var cacheKey = "HTNV_STATE_CACHE_V3_" + uc;
  var curRev = getRevisionProp06("STATE", uc);
  var cached = getChunkedCacheJson06(cacheKey);
  if (cached && cached.tinyTicks) {
    cached.rev = curRev;
    return cached;
  }
  var allProps = PropertiesService.getScriptProperties().getProperties();
  var prefix = getTickPrefixForUnit(uc);
  var tinyTicks = {};
  Object.keys(allProps).forEach(function(k) {
    if (k.indexOf(prefix) === 0) {
      try { tinyTicks[k.substring(prefix.length)] = JSON.parse(allProps[k]); } catch (e) {}
    }
  });
  var resObj = { status: "ok", version: SCRIPT_VERSION, unitCode: uc, rev: curRev, tinyTicks: tinyTicks };
  putChunkedCacheJson06(cacheKey, resObj, 21600);
  return resObj;
}

function saveSingleTickFromClient(k, kt, bg, gc, cb, sheetName, soku, unitCode, svCode, tsMs) {
  var uc = normalizeUnitCode06(unitCode, true);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties();
    var prefix = getTickPrefixForUnit(uc);
    var cleanSoku = String(soku || String(k).replace(/^\d+_/, "")).trim();
    if (cleanSoku) {
      var allP = props.getProperties();
      Object.keys(allP).forEach(function(existingK) {
        if (existingK.indexOf(prefix) === 0 && existingK !== (prefix + k)) {
          var tail = existingK.substring(prefix.length).replace(/^\d+_/, "").trim();
          if (tail === cleanSoku) {
            try { props.deleteProperty(existingK); } catch (eDel) {}
          }
        }
      });
    }
    props.setProperty(prefix + k, JSON.stringify([kt ? 1 : 0, bg || "", gc || "", cb || "", "", Number(svCode || 0), Number(tsMs || Date.now())]));
    clearStateServerCache(uc);
    if (sheetName && soku) {
      writeTickToGoogleSheet(uc, sheetName, soku, kt ? 1 : 0, bg || "", gc || "", cb || "");
      clearExtraSheetsServerCache(uc);
    }
    return "OK";
  } finally {
    lock.releaseLock();
  }
}

function saveTinyTicksFromClient(tinyJson, unitCode) {
  var uc = normalizeUnitCode06(unitCode, true);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties();
    var obj = JSON.parse(tinyJson || "{}");
    var prefix = getTickPrefixForUnit(uc);
    Object.keys(obj).forEach(function(k) { props.setProperty(prefix + k, JSON.stringify(obj[k])); });
    clearStateServerCache(uc);
    return "OK";
  } finally {
    lock.releaseLock();
  }
}

function saveStateFromClient(jsonStr) { return "OK"; }
function loadStateForClient(unitCode) { return JSON.stringify(loadStateObject(unitCode)); }
