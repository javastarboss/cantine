import { getfood } from "../food.unit/food.js";

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  onSnapshot,
  query,
  doc,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAgcibxEec8dwJb4TZuQrmeoUM3pjylrBk",
  authDomain: "food-canteen-app-77e31.firebaseapp.com",
  projectId: "food-canteen-app-77e31"
};

let app;
if (!getApps || getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}
const db = getFirestore(app);

// ─── Keep all fetched rows in memory so search can filter without re-fetching ───
let allRows = [];

// ─── Term helpers ─────────────────────────────────────────────────────────────

function getCurrentTermKey(date = new Date()) {
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  const academicYear = month >= 9 ? year : year - 1;
  if (month >= 9) return `${academicYear}_firstTerm`;
  if (month >= 1 && month < 4) return `${academicYear}_secondTerm`;
  return `${academicYear}_thirdTerm`;
}

function termKeyToLabel(key) {
  const m = String(key).match(/^(\d{4})_(firstTerm|secondTerm|thirdTerm)$/i);
  if (!m) return String(key);
  const academicYear = Number(m[1]);
  const term = m[2].toLowerCase();
  const pretty = term === "firstterm" ? "First Term" : term === "secondterm" ? "Second Term" : "Third Term";
  return `${pretty} ${academicYear}/${academicYear + 1}`;
}

function getCurrentTermLabel() {
  return termKeyToLabel(getCurrentTermKey());
}

function termSortValue(termKey) {
  const m = String(termKey).match(/^(\d{4})_(firstTerm|secondTerm|thirdTerm)$/i);
  if (!m) return [0, 99];
  const year = Number(m[1]);
  const term = m[2].toLowerCase();
  const order = term === "firstterm" ? 0 : term === "secondterm" ? 1 : 2;
  return [year, order];
}

// ─── Utility helpers ──────────────────────────────────────────────────────────

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[c] || c;
  });
}

function normalizeForSearch(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function computeRowTotal(amountUsed, currentBalance) {
  return parseNumber(amountUsed, 0) + parseNumber(currentBalance, 0);
}

function resolveItemPrice(item) {
  try {
    if (typeof getfood === "function") {
      const lookupKey = item?.save ?? item?.id ?? item?.name ?? item?.food ?? item?.title ?? null;
      if (lookupKey != null) {
        const food = getfood(lookupKey);
        const foodPrice = parseNumber(food?.price, NaN);
        if (Number.isFinite(foodPrice)) return foodPrice;
      }
    }
  } catch {}
  const directPrice = parseNumber(item?.price, NaN);
  if (Number.isFinite(directPrice)) return directPrice;
  const amount = parseNumber(item?.amount, NaN);
  if (Number.isFinite(amount)) return amount;
  return 0;
}

function computeCartTotal(cartSource) {
  const cart = Array.isArray(cartSource) ? cartSource : Array.isArray(cartSource?.cart) ? cartSource.cart : [];
  let sum = 0;
  for (const item of cart) {
    const price = resolveItemPrice(item);
    const qty = Math.max(1, parseNumber(item?.quantity, 1));
    sum += price * qty;
  }
  return sum;
}

function findTermRecord(terms, targetKey) {
  if (!terms || typeof terms !== "object") return null;
  if (Object.prototype.hasOwnProperty.call(terms, targetKey)) {
    return { key: targetKey, value: terms[targetKey] };
  }
  const targetNorm = normalizeForSearch(targetKey);
  for (const [k, v] of Object.entries(terms)) {
    if (normalizeForSearch(k) === targetNorm) return { key: k, value: v };
  }
  return null;
}

// ─── CSV Export (was missing entirely) ───────────────────────────────────────

function rowsToCsv(rows) {
  const headers = ["Name", "UserID", "Email", "Term", "Amount Paid", "Amount Used", "Current Balance"];
  const escape = val => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escape).join(","),
    ...rows.map(r => [
      r.name,
      r.userIdField,
      r.email,
      r.termLabel,
      computeRowTotal(r.amountUsed, r.currentBalance).toFixed(2),
      parseNumber(r.amountUsed, 0).toFixed(2),
      parseNumber(r.currentBalance, 0).toFixed(2)
    ].map(escape).join(","))
  ];
  return lines.join("\r\n");
}

function downloadCsv(csvString, filename) {
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
}

async function exportAllTermsCsv() {
  if (!allRows.length) {
    alert("No data to export.");
    return;
  }
  const date = new Date().toISOString().slice(0, 10);
  const csv = rowsToCsv(allRows);
  downloadCsv(csv, `feeding_history_${date}.csv`);
}

// ─── Styles ───────────────────────────────────────────────────────────────────

function injectStyles() {
  if (document.getElementById("history-styles")) return;
  const style = document.createElement("style");
  style.id = "history-styles";
  style.textContent = `
    body { margin: 0; text-align: center; font-family: Arial, Helvetica, sans-serif; background: linear-gradient(180deg, #0d0d0d 0%, #181818 100%); color: #fff; }
    .history-wrap { max-width: 1800px; margin: 20px auto; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,196,0,0.25); border-radius: 18px; box-shadow: 0 12px 30px rgba(0,0,0,0.35); overflow: hidden; }
    .history-title { background: linear-gradient(90deg, #111, #2a1f00); color: #ffcc33; padding: 18px 20px; font-size: 22px; font-weight: 900; letter-spacing: 0.5px; }
    .search-box { display: flex; align-items: center; gap: 12px; padding: 15px 20px; background: rgba(255,255,255,0.05); border-bottom: 1px solid rgba(255,196,0,0.2); }
    .search-input { flex: 1; max-width: 500px; padding: 12px 20px; border: 1px solid rgba(255,196,0,0.4); border-radius: 9999px; background: #222; color: #fff; font-size: 15px; outline: none; }
    .search-input:focus { border-color: #ffcc33; box-shadow: 0 0 0 3px rgba(255,204,51,0.2); }
    .csv-btn { padding: 10px 20px;transition: 0.15s scale ease; border-radius: 20px; background: linear-gradient(180deg,#ffcf33,#d49f00); color: #111; border: none; font-weight: 800; cursor: pointer; font-size: 14px; white-space: nowrap; border-bottom: 8px solid #664600; }
    .csv-btn:hover { opacity: 0.9; }
    .csv-btn:active{ scale:0.8}
    table { width: 100%; border-collapse: collapse; background: #111; color: #fff; }
    th { background: #1f1f1f; color: #ffcc33; padding: 14px 12px; text-align: left; border-bottom: 1px solid rgba(255,196,0,0.3); }
    td { padding: 14px 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.34); }
    tr:hover { background: rgba(255,196,0,0.06); }
    tr:nth-child(even) { background: rgba(255,255,255,0.02); }
    .empty-state { padding: 30px; text-align: center; color: #bbb; }
    .no-match { padding: 22px; text-align: center; color: #888; font-style: italic; }
  `;
  document.head.appendChild(style);
}

function ensureUI() {
  injectStyles();
  let container = document.getElementById("container");
  if (!container) {
    container = document.createElement("div");
    container.id = "container";
    document.body.appendChild(container);
  }
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderTermHistoryTable(rows, title = "Feeding History") {
  ensureUI();
  const container = document.getElementById("container");
  if (!container) return;

  container.innerHTML = "";

  const wrap = document.createElement("div");
  wrap.className = "history-wrap";

  // Title
  const titleBar = document.createElement("div");
  titleBar.className = "history-title";
  titleBar.textContent = title;
  wrap.appendChild(titleBar);

  // Search + CSV button
  const searchBox = document.createElement("div");
  searchBox.className = "search-box";

  const searchInput = document.createElement("input");
  searchInput.type = "text";
  searchInput.id = "search-input";
  searchInput.placeholder = "🔎 Search Name, UserID, Email, Term...";
  searchInput.className = "search-input";

  const csvBtn = document.createElement("button");
  csvBtn.id = "csv-btn";
  csvBtn.className = "csv-btn";
  csvBtn.textContent = "CSV";

  searchBox.appendChild(searchInput);
  searchBox.appendChild(csvBtn);
  wrap.appendChild(searchBox);

  // Table container — swap tbody only when searching, no full re-render
  const table = document.createElement("table");
  table.id = "main-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Name</th>
        <th>UserID</th>
        <th>Email</th>
        <th>Term</th>
        <th style="text-align:right;">Amount Paid</th>
        <th style="text-align:right;">Amount Used</th>
        <th style="text-align:right;">Current Balance</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  wrap.appendChild(table);
  container.appendChild(wrap);

  // Render rows into tbody
  function renderRows(rowsToShow) {
    const tbody = table.querySelector("tbody");
    if (!rowsToShow || rowsToShow.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="no-match">No records found</td></tr>`;
      return;
    }
    tbody.innerHTML = rowsToShow.map(r => `
      <tr>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.userIdField)}</td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.termLabel)}</td>
        <td style="text-align:right;">${computeRowTotal(r.amountUsed, r.currentBalance).toFixed(2)}</td>
        <td style="text-align:right;">${parseNumber(r.amountUsed, 0).toFixed(2)}</td>
        <td style="text-align:right;">${parseNumber(r.currentBalance, 0).toFixed(2)}</td>
      </tr>
    `).join("");
  }

  // Initial render
  renderRows(rows);

  // Search — filters in memory, no Firestore call
  searchInput.addEventListener("input", () => {
    const term = normalizeForSearch(searchInput.value.trim());
    if (!term) {
      renderRows(allRows);
      return;
    }
    const filtered = allRows.filter(r =>
      [r.name, r.userIdField, r.email, r.termLabel].some(field =>
        normalizeForSearch(field).includes(term)
      )
    );
    renderRows(filtered);
  });

  // CSV export
  csvBtn.addEventListener("click", async () => {
    csvBtn.disabled = true;
    csvBtn.textContent = "Exporting...";
    try {
      await exportAllTermsCsv();
    } catch (err) {
      console.error(err);
      alert("CSV export failed.");
    } finally {
      csvBtn.disabled = false;
      csvBtn.textContent = "Export CSV";
    }
  });
}

// ─── Fetch & build rows ───────────────────────────────────────────────────────

async function fetchAndShowUsers() {
  try {
    const usersCol = collection(db, "users");
    const snap = await getDocs(usersCol);

    if (!snap || !snap.docs) {
      renderTermHistoryTable([], "Feeding History");
      return;
    }

    const currentTermKey = getCurrentTermKey();
    const currentTermLabel = getCurrentTermLabel();
    const rows = [];

    for (const d of snap.docs) {
      const u = d.data() || {};
      const name = u.name || "";
      const userIdField = u.id != null ? String(u.id) : d.id;
      const email = u.email || "";
      const money = parseNumber(u.money, 0);
      const terms = u.terms && typeof u.terms === "object" ? u.terms : {};

      const termMap = new Map();

      for (const [termKey, termData] of Object.entries(terms)) {
        termMap.set(termKey, {
          termKey,
          termLabel: termData?.termLabel || termKeyToLabel(termKey),
          amountUsed: parseNumber(termData?.amountUsed, 0)
        });
      }

      const currentStoredRecord = findTermRecord(terms, currentTermKey);
      const currentStoredAmount = parseNumber(currentStoredRecord?.value?.amountUsed, 0);
      const currentLiveAmount = computeCartTotal(u);
      const currentDisplayedAmount = Math.max(currentStoredAmount, currentLiveAmount);

      if (currentStoredRecord) {
        termMap.set(currentStoredRecord.key, {
          termKey: currentStoredRecord.key,
          termLabel: currentStoredRecord.value?.termLabel || termKeyToLabel(currentStoredRecord.key),
          amountUsed: currentDisplayedAmount
        });
      } else {
        termMap.set(currentTermKey, {
          termKey: currentTermKey,
          termLabel: currentTermLabel,
          amountUsed: currentDisplayedAmount
        });
      }

      const userRows = Array.from(termMap.values()).sort((a, b) => {
        const [ay, ao] = termSortValue(a.termKey);
        const [by, bo] = termSortValue(b.termKey);
        if (ay !== by) return ay - by;
        return ao - bo;
      });

      for (const term of userRows) {
        rows.push({
          name,
          userIdField,
          email,
          termKey: term.termKey,
          termLabel: term.termLabel,
          amountUsed: term.amountUsed,
          currentBalance: money
        });
      }
    }

    rows.sort((a, b) => {
      const aName = String(a.name || "").toLowerCase();
      const bName = String(b.name || "").toLowerCase();
      if (aName < bName) return -1;
      if (aName > bName) return 1;
      const [ay, ao] = termSortValue(a.termKey);
      const [by, bo] = termSortValue(b.termKey);
      if (ay !== by) return ay - by;
      return ao - bo;
    });

    // Store in memory for search + CSV
    allRows = rows;
    renderTermHistoryTable(rows, "Feeding History");

  } catch (err) {
    console.error("Error fetching users:", err);
    alert("Failed to fetch users — see console for details.");
    renderTermHistoryTable([], "Feeding History");
  }
}

// ─── Init ─────────────────────────────────────────────────────────────────────

ensureUI();
fetchAndShowUsers();

function startRealtimeUsers() {
  const q = query(collection(db, "users"));
  onSnapshot(q, () => fetchAndShowUsers());
}
startRealtimeUsers();