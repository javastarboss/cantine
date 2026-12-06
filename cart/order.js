import { cart } from "./cart.js";
import { getfood } from "../food.unit/food.js";
import { deliveryOptions } from "./delivery-option.js";
import dayjs from "https://unpkg.com/supersimpledev@8.5.0/dayjs/esm/index.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  collection,
  getDocs,
  setDoc,
  query,
  where,
  updateDoc,
  increment,
  addDoc,
  Timestamp
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAgcibxEec8dwJb4TZuQrmeoUM3pjylrBk",
  authDomain: "food-canteen-app-77e31.firebaseapp.com",
  projectId: "food-canteen-app-77e31"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth();
const stores = getFirestore(app);



function Loading(){
  setTimeout(()=>{
    const loader = document.getElementById("loading-screen")
    if(loader) {
      loader.style.display = "none";
      loader.classList.add('hidden');
      setTimeout(()=> loader.remove(), 300)
    }
  }, 1300)
}

onAuthStateChanged(auth, async(user)=>{
  if(user){
    Loading()
    const store = doc(stores, 'users', user.uid);
    const togetstore = await getDoc(store)
    if(togetstore.exists()){
      const cart = togetstore.data().cart ;
      display(cart)
      dayjs()
    }
  } else {
    window.location.href='login.html';
  }
})

async function display(cart) {
  const user = auth.currentUser;
  let userName = "Anonymous";
  if (user) {
    const userRef = doc(stores, "users", user.uid);
    const docSnap = await getDoc(userRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      userName = data.name || "Anonymous";
    }
  }

  const all = document.querySelector('.js-orders');
  if (!all) return;
  let sets = "";

  cart.forEach(inner => {
    const matchingfood = getfood(inner.save);
    if (!matchingfood) return;

    const deliveryOption = deliveryOptions.find(o => o.id === inner.deliveryOptionId) || { deliveryDays: 0 };
    const dateString = dayjs().add(deliveryOption.deliveryDays, 'days').format('dddd D MMMM YYYY');
    const totalPrice = Number(matchingfood.price || 0) * Number(inner.quantity || 0);

    sets += `
      <div class="order-container">
        <div class="order-header">
          <div class="order-header-left-section">
            <div class="order-date"><img class='img' src = 'images1/iconss/sbeclogo.png'><br>
              <div class="order-header-label label">Order Placed: ${dateString}</div>
            </div>
          </div>
        </div>

        <div class="product-details">
          <div class="order-header-right-section">
            <div class="order-header-label">Name: ${userName}</div>
          </div>
            <div class="product-name">Order: ${matchingfood.name}</div>
            <div class="product-delivery-date foodi">Price: D${matchingfood.price}</div>
            <div class="product-quantity "> Ordered: ${inner.quantity}</div>
            <div class="order-total">
              <div class="order-header-label">Total: D${totalPrice.toFixed(2)}</div>
            </div>
        </div>
      </div>
    `;
  });

  all.innerHTML = sets;
}
display(cart);

async function printAllReceipts() {
  try {
    const usersCol = collection(stores, 'users');
    const snapshot = await getDocs(usersCol);

    if (snapshot.empty) {
      alert('No users found.');
      return;
    }

    let receiptsHtml = '';

    snapshot.forEach(userDoc => {
      const userData = userDoc.data();
      const userName = userData.name || 'Anonymous';
      const cart = Array.isArray(userData?.cart) ? userData.cart : [];
      if (!cart.length) return;

      cart.forEach(inner => {
        const matchingfood = getfood(inner.save);
        if (!matchingfood) return;

        const deliveryOption = deliveryOptions.find(o => o.id === inner.deliveryOptionId) || { deliveryDays: 0 };
        const dateString = dayjs().add(deliveryOption.deliveryDays, 'days').format('dddd D MMMM YYYY');
        const totalPrice = Number(matchingfood.price || 0) * Number(inner.quantity || 0);

        // ── receipt structure now matches history.js ──
        receiptsHtml += `
        <div class="order-container">
          <div style="background:#000;color:#fff;padding:15px;text-align:center;">
            <img src="images1/iconss/sbeclogo.png" />
            <div style="font-weight:900;">Order Placed: ${dateString}</div>
          </div>
          <div style="background:#fff;padding:15px;border:1px solid #000;border-top:none;">
            <div style="border-bottom:1px solid #000;padding:10px 0;font-weight:700;">Name: ${escapeHtml(userName)}</div>
            <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Order: ${escapeHtml(matchingfood.name)}</div>
            <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Price: D${matchingfood.price}</div>
            <div style="border-bottom:1px solid #000;padding:20px 0;font-weight:700;">Ordered: ${inner.quantity}</div>
            <div style="padding:5px 0;font-weight:900;border-top:1px solid #000;">Total: D${totalPrice.toFixed(2)}</div>
          </div>
        </div>
        <div style="page-break-after:always;"></div>
        `;
      });
    });

    if (!receiptsHtml) {
      alert('No receipts to print.');
      return;
    }

    // ── print window style now matches history.js's openPrintWindow ──
    const fullHtml = `
      <html>
      <head>
        <title>All Receipts</title>
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>
          body { margin: 0; padding: 10px; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; font-size: 14px; }
          .order-container { width: 280px; margin: 0 auto; border: 1px solid #000; page-break-inside: avoid; }
          img { width: 90px; display: block; margin: 8px auto 6px; }
        </style>
      </head>
      <body>
        ${receiptsHtml}
      </body>
      </html>
    `;

    const w = window.open('', '_blank', 'top=50,left=50,width=420,height=800');
    if (!w) { alert('Popup blocked — allow popups to print.'); return; }
    w.document.open();
    w.document.write(fullHtml);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); }, 500);

    // deletion only after user confirms post-print
    w.onafterprint = async () => {
      const confirmed = confirm('Have the coupons been printed successfully?\n\nThis will delete the ordered food.');
      if (!confirmed) return;

      try {
        const snapshotAfterPrint = await getDocs(usersCol);
        for (const userDoc of snapshotAfterPrint.docs) {
          const userData = userDoc.data();
          const userName = userData.name || 'Anonymous';
          const cart = Array.isArray(userData?.cart) ? userData.cart : [];
          if (!cart.length) continue;

          for (const inner of cart) {
            const matchingfood = getfood(inner.save);
            if (!matchingfood) continue;
            const now = new Date();
            const expiresAt = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
            await addDoc(collection(stores, "printedCoupons"), {
              name: userName,
              userId: userDoc.id,
              food: matchingfood.name,
              quantity: inner.quantity,
              price: matchingfood.price,
              totalPrice: Number(matchingfood.price || 0) * Number(inner.quantity || 0),
              printedAt: Timestamp.fromDate(now),
              expiresAt: Timestamp.fromDate(expiresAt)
            });
          }

          await updateDoc(userDoc.ref, { cart: [] });
        }
        alert('All printed orders have been deleted from carts.');
      } catch (e) {
        console.error('Delete after print failed:', e);
        alert('Failed to delete cart after printing.');
      }
    };

  } catch (err) {
    console.error(err);
    alert('Failed to fetch or print receipts.');
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"]/g, s =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[s]
  );
}

document.getElementById('print-all-btn')?.addEventListener('click', () => {
  if (!confirm('Print all receipts now?')) return;
  printAllReceipts();
});



// ---- Bulk upload (image OCR + CSV) ----

const _bulkInput = document.createElement('input');
_bulkInput.type = 'file';
_bulkInput.accept = 'image/*,.csv,.xlsx,.xls';
_bulkInput.multiple = true;
_bulkInput.style.display = 'none';
document.body.appendChild(_bulkInput);

window.processBulkImageUpload = () => _bulkInput.click();

function parseCsv(text) {
  const results = [];
  const lines = text.split(/\r?\n/).filter(l => l.trim());

  for (const line of lines) {
    const cols = line.split(/,|\t/).map(c => c.trim().replace(/^"|"$/g, ''));
    const rawId = cols[1] || '';
    const idMatch = rawId.match(/^(\d{6,8}[A-Za-z]?)$/i);
    if (!idMatch) continue;
    const id = idMatch[1].toUpperCase();
    const rawAmt = (cols[3] || '').replace(/[^\d]/g, '');
    const amount = Number(rawAmt);
    if (!amount || Number.isNaN(amount)) continue;
    results.push({ id, amount });
  }
  return results;
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

async function ocrFile(file) {
  if (typeof Tesseract === 'undefined') {
    throw new Error('Tesseract not loaded. Make sure the script tag is in your HTML.');
  }
  const worker = Tesseract.createWorker({
    logger: m => console.log('ocr', file.name, m)
  });
  await worker.load();
  await worker.loadLanguage('eng');
  await worker.initialize('eng');
  const { data } = await worker.recognize(file);
  await worker.terminate();
  return data?.text || '';
}

function parseLinesForIdAmount(text) {
  const results = [];
  if (!text || typeof text !== 'string') return results;

  const clean = text
    .replace(/\u00A0/g, ' ')
    .replace(/[,|•·\t]/g, ' ')
    .replace(/[^\S\r\n]+/g, ' ')
    .replace(/\r/g, '\n')
    .trim();

  const globalRegex = /(\d{6,8}[A-Za-z]?)\D+([0-9]{3,6})/g;
  const matches = Array.from(clean.matchAll(globalRegex));
  for (const m of matches) {
    const rawId = m[1].trim();
    const rawAmt = m[2].trim();
    const id = rawId.replace(/\s+/g, '').toUpperCase();
    const amount = Number(rawAmt);
    if (!Number.isNaN(amount)) results.push({ id, amount, raw: m[0] });
  }
  return results;
}

async function processFilesAndUpdateFirestore(files) {
  try {
    if (!files || files.length === 0) {
      alert('No files selected.');
      return;
    }

    const extractedEntries = [];

    for (const f of Array.from(files)) {
      const isCsv = f.name.match(/\.(csv|txt)$/i) || f.type === 'text/csv' || f.type === 'text/plain';

      if (isCsv) {
        console.log('Reading CSV:', f.name);
        const text = await readFileAsText(f);
        const parsed = parseCsv(text);
        console.log(`CSV parsed ${parsed.length} entries from ${f.name}`);
        parsed.forEach(p => p.sourceFile = f.name);
        extractedEntries.push(...parsed);
      } else {
        console.log('Starting OCR for', f.name);
        const text = await ocrFile(f);
        console.log('OCR text for', f.name, text.slice(0, 200));
        const parsed = parseLinesForIdAmount(text);
        parsed.forEach(p => p.sourceFile = f.name);
        extractedEntries.push(...parsed);
      }
    }

    if (extractedEntries.length === 0) {
      alert('No ID/amount rows found. For CSV: make sure columns are Date | ID | (blank) | Amount. For images: try a clearer photo.');
      return;
    }

    const agg = {};
    extractedEntries.forEach(e => {
      const key = String(e.id).replace(/\s+/g, '').toUpperCase();
      agg[key] = (agg[key] || 0) + Number(e.amount || 0);
    });

    let summary = `Found ${extractedEntries.length} entries → ${Object.keys(agg).length} unique IDs:\n\n`;
    Object.entries(agg).forEach(([id, amount]) => {
      summary += `${id}: ${amount}\n`;
    });
    summary += '\nProceed to update Firestore?';

    if (!confirm(summary)) {
      console.log('User cancelled Firestore update.');
      return;
    }

    console.log('Extracted entries (raw):', extractedEntries);
    console.log('Aggregated totals (agg):', agg);

    const updates = [];
    const notFound = [];

    for (const [studentId, totalAmount] of Object.entries(agg)) {
      try {
        console.log('Matching studentId:', studentId, 'totalAmount:', totalAmount);
        const q = query(collection(stores, 'users'), where('id', '==', String(studentId)));
        const snap = await getDocs(q);

        if (snap.empty) {
          console.warn('No user found for id:', studentId);
          notFound.push(studentId);
          continue;
        }

        for (const userDoc of snap.docs) {
          updates.push(updateDoc(userDoc.ref, { money: increment(Number(totalAmount)) }));
          console.log(`Queued update for doc ${userDoc.ref.path} : +${totalAmount}`);
        }
      } catch (err) {
        console.error('Failed matching/updating for id', studentId, err);
      }
    }

    await Promise.all(updates);
    console.log('All queued updates completed.');

    let doneMsg = `Done — ${updates.length} user(s) updated.`;
    if (notFound.length) doneMsg += `\n\nNot found in Firestore:\n${notFound.join(', ')}`;
    alert(doneMsg);

  } catch (err) {
    console.error('Processing failed', err);
    alert('An error occurred while processing. See console for details.');
  }
}

_bulkInput.addEventListener('change', (ev) => {
  const files = ev.target.files;
  if (!files || files.length === 0) return;
  processFilesAndUpdateFirestore(files);
  _bulkInput.value = '';
});
// ---- END uploader ----



// ----------------- Export users purchases to CSV -----------------
async function exportUsersPurchasesToCsv() {
  try {
    const usersCol = collection(stores, 'users');
    const snap = await getDocs(usersCol);
    if (snap.empty) {
      alert('No users found.');
      return;
    }

    const header = ['Name','UserID','Email','Food','ordered','UnitPrice','AmountReduced', 'CurrentAmount'];
    const rows = [header];

    for (const userDoc of snap.docs) {
      const userData = userDoc.data() || {};
      const userName = userData.name || '';
      const userIdField = userData.id 
      const email = userData.email || '';
      const money = userData.money || '';
      const cart = Array.isArray(userData.cart) ? userData.cart : [];

      if (!cart.length) continue;

      for (const item of cart) {
        const matching = typeof getfood === 'function' ? getfood(item.save) : null;
        const foodName = matching?.name || item.save || '';
        const unitPrice = Number(matching?.price ?? item.price ?? 0);
        const qty = Number(item.quantity ?? 1);
        const total = (unitPrice * qty) || 0;
        const amountReduced = (money - unitPrice) || 0;
        rows.push([
          userName,
          userIdField,
          email,
          foodName,
          String(qty),
          String(unitPrice),
          String(total)
        ]);
      }
    }

    function escapeCsvCell(cell) {
      if (cell == null) return '';
      const str = String(cell);
      if (/[,"\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }

    const csvText = '\uFEFF' + rows.map(r => r.map(escapeCsvCell).join(',')).join('\r\n');

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'users_purchases.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    alert('CSV exported: users_purchases.csv (check your downloads).');
  } catch (err) {
    console.error('Export CSV failed:', err);
    alert('Failed to export CSV. Check console for details.');
  }
}

window.exportUsersCsv = exportUsersPurchasesToCsv;

const exportBtn = document.getElementById('export-users-csv');
if (exportBtn) exportBtn.addEventListener('click', exportUsersPurchasesToCsv);