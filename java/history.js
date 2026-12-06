import { getfood } from "../food.unit/food.js";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  doc,
  deleteDoc,
  writeBatch,
  query,
  where
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAgcibxEec8dwJb4TZuQrmeoUM3pjylrBk",
  authDomain: "food-canteen-app-77e31.firebaseapp.com",
  projectId: "food-canteen-app-77e31"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

let fullRows = [];
let currentSearchTerm = "";


function injectStyles() {
  if (document.getElementById("history-styles")) return;
  const style = document.createElement("style");
  style.id = "history-styles";
  style.textContent = `
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: linear-gradient(180deg, #0d0d0d 0%, #181818 100%); color: #fff; }
    #container { padding: 20px; margin-top: 0px; }
    .history-wrap { max-width: 1500px;min-width:600px; margin: 0 auto; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,196,0,0.25); border-radius: 18px; box-shadow: 0 12px 30px rgba(0,0,0,0.35); overflow: hidden; }
    .history-title { background: linear-gradient(90deg, #111, #2a1f00); color: #ffcc33; padding: 18px 20px; font-size: 22px; font-weight: 900; letter-spacing: 0.5px; border-bottom: 1px solid rgba(255,196,0,0.2); }
    .history-table { width: 100%; border-collapse: collapse; background: #111; color: #fff; }
    .history-table thead th { background: #1f1f1f; color: #ffcc33; text-align: left; padding: 14px 12px; font-size: 14px; border-bottom: 1px solid rgba(255,196,0,0.18); }
    .history-table tbody td { padding: 14px 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.35); font-size: 14px; vertical-align: middle; }
    .history-table tbody tr:hover { background: rgba(255,196,0,0.06); } 
    .history-table tbody tr:nth-child(even) { background: rgba(255,255,255,0.02); }
    .history-btn { background: linear-gradient(180deg, #ffd900 0%, #ffa600 100%); color: #111; border: none; padding: 10px 16px; border-radius: 10px; cursor: pointer; font-weight: 800; border-bottom: 4px solid rgb(150, 110, 3); box-shadow: 0 6px 16px rgba(0,0,0,0.25); transition: transform 0.15s ease, opacity 0.15s ease; }
    .history-btn:hover { transform: translateY(-1px); opacity: 0.95; }
    .history-btn:active { transform: scale(0.97); }
    .empty-state { padding: 22px; text-align: center; color: #ffffff; }
    .time-pending { color: #ffffff; font-style: italic; font-size: 13px; }
    .time-active  { color: #ffcc33; font-weight: 700; font-size: 13px; white-space: nowrap; }
    .time-warning { color: #ff6b35; font-weight: 700; font-size: 13px; white-space: nowrap; }
    .receipt-page { font-family: Arial, Helvetica, sans-serif; background: #fff; color: #000; margin: 0; padding: 0; }
    .order-container { width: 280px; margin: 20px auto; box-shadow: 0 10px 15px rgba(0,0,0,0.4); }

    .search-box { padding: 15px 20px; background: rgba(255,255,255,0.05); border-bottom: 1px solid rgba(255,196,0,0.2); }
    .search-input { 
      width: 100%; max-width: 500px; padding: 12px 20px; 
      border: 1px solid rgba(255,196,0,0.4); border-radius: 9999px; 
      background: #222; color: #fff; font-size: 15px; outline: none; 
    }
    .search-input:focus { border-color: #ffcc33; box-shadow: 0 0 0 3px rgba(255,204,51,0.2); }
  `;
  document.head.appendChild(style);
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"]/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[s] || s));
}

function parseNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toDate(value) {
  if (!value) return null;
  try {
    if (value?.toDate) return value.toDate();
    if (value?.seconds) return new Date(value.seconds * 1000);
    return new Date(value);
  } catch {
    return null;
  }
}

function normalizeForSearch(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function resolveItemPrice(item) {
  try {
    const key = item?.save ?? item?.id ?? item?.name ?? null;
    if (key != null) {
      const food = getfood(key);
      const p = parseNumber(food?.price, NaN);
      if (Number.isFinite(p)) return p;
    }
  } catch {}
  return parseNumber(item?.price, 0);
}

// NEW: Missing resolveUserByUid function (this was the main problem)
async function resolveUserByUid(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, "users", String(uid)));
    if (snap.exists()) return { ref: snap.ref, data: snap.data(), id: snap.id };
  } catch {}
  try {
    const q = query(collection(db, "users"), where("id", "==", String(uid)));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return { ref: d.ref, data: d.data(), id: d.id };
    }
  } catch {}
  return null;
}


async function cleanupExpiredCoupons() {
  try {
    const snap = await getDocs(collection(db, "printedCoupons"));
    const now = Date.now();
    const batch = writeBatch(db);
    snap.forEach(d => {
      const exp = toDate(d.data()?.expiresAt);
      if (exp && exp.getTime() <= now) batch.delete(d.ref);
    });
    await batch.commit();
  } catch (e) {
    console.warn("Cleanup error:", e);
  }
}


function openPrintWindow(html, title) {
  const win = window.open("", "_blank", "width=400,height=600");
  if (!win) {
    alert("Popup blocked — allow popups to print.");
    return;
  }
  win.document.open();
  win.document.write(`
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { margin: 0; padding: 10px; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; font-size: 14px; }
          .order-container { width: 280px; margin: 0 auto; border: 1px solid #000; }
          img { width: 90px; display: block; margin: 8px auto 6px; }
        </style>
      </head>
      <body>${html}</body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 600);
}

async function printCartItem(uid, itemIndex) {
  try {
    const resolved = await resolveUserByUid(uid);
    if (!resolved) { alert("User not found."); return; }
    const userData = resolved.data || {};
    const userName = userData.name || "Anonymous";
    const cart = Array.isArray(userData.cart) ? userData.cart : [];
    const item = cart[itemIndex];
    if (!item) { alert("Item not found."); return; }
    const food = getfood(item.save);
    if (!food) { alert("Food not found."); return; }
    const quantity = parseNumber(item.quantity, 1);
    const price = parseNumber(food.price, resolveItemPrice(item));
    const totalPrice = price * quantity;
    const dateString = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const html = `
      <div class="order-container">
        <div style="background:#000;color:#fff;padding:15px;text-align:center;">
          <img src="images1/iconss/sbeclogo.png" style="width:100px;display:block;margin:0 auto 10px;" />
          <div style="font-weight:900;">Order Placed: ${dateString}</div>
        </div>
        <div style="background:#fff;padding:15px;border:1px solid #000;border-top:none;">
          <div style="border-bottom:1px solid #000;padding:10px 0;font-weight:700;">Name: ${escapeHtml(userName)}</div>
          <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Order: ${escapeHtml(food.name)}</div>
          <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Price: D${price}</div>
          <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Ordered: ${quantity}</div>
          <div style="padding:5px 0;font-weight:900;border-top:1px solid #000;">Total: D${totalPrice.toFixed(2)}</div>
        </div>
      </div>`;
    openPrintWindow(html, `Receipt - ${escapeHtml(userName)}`);
  } catch (err) {
    console.error(err);
    alert("Failed to print coupon.");
  }
}

async function printPrintedItem(id) {
  try {
    const snap = await getDoc(doc(db, "printedCoupons", id));
    if (!snap.exists()) { alert("Coupon not found."); return; }
    const u = snap.data() || {};
    const userName = u.name || "Anonymous";
    const foodName = u.food || "";
    const price = parseNumber(u.price, 0);
    const quantity = parseNumber(u.quantity, 1);
    const totalPrice = parseNumber(u.totalPrice, 0);
    const dateString = toDate(u.printedAt)?.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) || new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const html = `
      <div class="order-container">
        <div style="background:#000;color:#fff;padding:15px;text-align:center;">
          <img src="images1/iconss/sbeclogo.png" style="width:100px;display:block;margin:0 auto 10px;" />
          <div style="font-weight:900;">Order Placed: ${dateString}</div>
        </div>
        <div style="background:#fff;padding:15px;border:1px solid #000;border-top:none;">
          <div style="border-bottom:1px solid #000;padding:10px 0;font-weight:700;">Name: ${escapeHtml(userName)}</div>
          <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Order: ${escapeHtml(foodName)}</div>
          <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Price: D${price}</div>
          <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Ordered: ${quantity}</div>
          <div style="padding:5px 0;font-weight:900;border-top:1px solid #000;">Total: D${totalPrice.toFixed(2)}</div>
        </div>
      </div>`;
    openPrintWindow(html, `Receipt - ${escapeHtml(userName)}`);
  } catch (err) {
    console.error(err);
    alert("Failed to print coupon.");
  }
}

function startCountdownTicker() {
  function tick() {
    document.querySelectorAll(".time-cell[data-expires-ms]").forEach(cell => {
      const expiresMs = parseInt(cell.dataset.expiresMs, 10);
      const diff = expiresMs - Date.now();
      if (diff <= 0) {
        const row = cell.closest("tr");
        if (row) row.remove();
        return;
      }
      const totalSecs = Math.floor(diff / 1000);
      const days = Math.floor(totalSecs / 86400);
      const hours = Math.floor((totalSecs % 86400) / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      cell.textContent = days > 0 ? `${days}d ${hours}h ${mins}m` : `${hours}h ${mins}m`;
      cell.className = `time-cell ${days < 1 ? "time-warning" : "time-active"}`;
    });
  }
  tick();
  setInterval(tick, 60000);
}


function renderTable(rowsToShow = fullRows) {
  const container = document.getElementById("container");
  if (!container) return;

  let wrap = document.querySelector(".history-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "history-wrap";
    container.appendChild(wrap);

    const titleBar = document.createElement("div");
    titleBar.className = "history-title";
    titleBar.textContent = "Order History";
    wrap.appendChild(titleBar);

    const searchBox = document.createElement("div");
    searchBox.className = "search-box";
    searchBox.innerHTML = `
      <input type="text" id="global-search" placeholder="🔎 Search Name, UserID, Food, Qty, Total..." class="search-input">
    `;
    wrap.appendChild(searchBox);

    const searchInput = searchBox.querySelector("#global-search");
    searchInput.value = currentSearchTerm;

    searchInput.addEventListener("input", () => {
      currentSearchTerm = searchInput.value.trim();
      filterAndRender();
    });
  }

  let oldTable = wrap.querySelector("table");
  if (oldTable) oldTable.remove();

  const table = document.createElement("table");
  table.className = "history-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Name</th>
        <th style="text-align:center;">UserID</th>
        <th style="text-align:center;">Food</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:center;">Total</th>
        <th style="text-align:center;">Time Left</th>
        <th style="text-align:center;">Coupon</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");

  if (!rowsToShow || rowsToShow.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No records found</td></tr>`;
  } else {
    rowsToShow.forEach(r => {
      const tr = document.createElement("tr");
      if (r.source === "printed") tr.dataset.couponId = r.id;

      let timeCell = r.source === "cart" 
        ? `<span class="time-pending">10d 0h 0m</span>`
        : (() => {
            const expiresMs = toDate(r.expiresAt)?.getTime() || 0;
            const diff = expiresMs - Date.now();
            if (diff <= 0) return `<span class="time-warning">Expired</span>`;
            const totalSecs = Math.floor(diff / 1000);
            const days = Math.floor(totalSecs / 86400);
            const hours = Math.floor((totalSecs % 86400) / 3600);
            const mins = Math.floor((totalSecs % 3600) / 60);
            const text = days > 0 ? `${days}d ${hours}h ${mins}m` : `${hours}h ${mins}m`;
            const cls = days < 1 ? "time-warning" : "time-active";
            return `<span class="time-cell ${cls}" data-expires-ms="${expiresMs}">${text}</span>`;
          })();

      const btnAttrs = r.source === "cart"
        ? `data-source="cart" data-uid="${escapeHtml(r.uid)}" data-index="${r.itemIndex}"`
        : `data-source="printed" data-id="${escapeHtml(r.id)}"`;

      tr.innerHTML = `
        <td>${escapeHtml(r.name)}</td>
        <td style="text-align:center;">${escapeHtml(r.uid)}</td>
        <td style="text-align:center;">${escapeHtml(r.food)}</td>
        <td style="text-align:center;">${escapeHtml(r.quantity)}</td>
        <td style="text-align:center;">D${parseNumber(r.total, 0).toFixed(2)}</td>
        <td style="text-align:center;">${timeCell}</td>
        <td style="text-align:center;">
          <button class="history-btn print-btn" ${btnAttrs}>Print</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  wrap.appendChild(table);

  table.addEventListener("click", (e) => {
    const btn = e.target.closest(".print-btn");
    if (!btn) return;

    if (btn.dataset.source === "cart") {
      const uid = btn.dataset.uid;
      const index = parseInt(btn.dataset.index, 10);
      if (uid && !isNaN(index)) {
        printCartItem(uid, index);
      }
    } else if (btn.dataset.source === "printed") {
      const id = btn.dataset.id;
      if (id) {
        printPrintedItem(id);
      }
    }
  });

  startCountdownTicker();
}

function filterAndRender() {
  const term = normalizeForSearch(currentSearchTerm);
  const filtered = fullRows.filter(r => {
    if (!term) return true;
    return [
      r.name || "",
      r.uid || "",
      r.food || "",
      String(r.quantity || ""),
      String(r.total || "")
    ].some(field => normalizeForSearch(field).includes(term));
  });
  renderTable(filtered);
}

// Main fetch function (unchanged)
async function fetchAndShow() {
  injectStyles();
  await cleanupExpiredCoupons();

  try {
    const rows = [];
    const now = Date.now();

    const usersSnap = await getDocs(collection(db, "users"));
    for (const d of usersSnap.docs) {
      const u = d.data() || {};
      const name = u.name || "";
      const uid = u.id != null ? String(u.id) : d.id;
      const cart = Array.isArray(u.cart) ? u.cart : [];
      cart.forEach((item, itemIndex) => {
        const food = getfood(item.save);
        if (!food) return;
        const quantity = parseNumber(item.quantity, 1);
        const price = parseNumber(food.price, resolveItemPrice(item));
        rows.push({
          source: "cart",
          name, uid,
          food: food.name,
          quantity,
          total: price * quantity,
          itemIndex
        });
      });
    }

    const printedSnap = await getDocs(collection(db, "printedCoupons"));
    for (const d of printedSnap.docs) {
      const u = d.data() || {};
      const expDate = toDate(u.expiresAt);
      if (expDate && expDate.getTime() <= now) continue;

      rows.push({
        source: "printed",
        id: d.id,
        name: u.name || "",
        uid: u.userId || "",
        food: u.food || "",
        quantity: parseNumber(u.quantity, 1),
        total: parseNumber(u.totalPrice, 0),
        expiresAt: u.expiresAt
      });
    }

    rows.sort((a, b) => {
      if (a.source !== b.source) return a.source === "cart" ? -1 : 1;
      return String(a.name).localeCompare(String(b.name));
    });

    fullRows = rows;
    renderTable(fullRows);

  } catch (err) {
    console.error("Error fetching data:", err);
    alert("Failed to load — see console for details.");
    renderTable([]);
  }
}

// Initialize
injectStyles();
fetchAndShow();