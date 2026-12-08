// timers.js
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  deleteDoc,
  getDoc
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

export let timersMap = {}; // timerId -> expiryUnixSeconds (UTC)
const LOCK_DURATION_MS = 1800 * 1000; // 30 minutes

let unsubscribeTimers = null;
let attachedForUid = null;
let tickInterval = null;

function nowUnix() { return Math.floor(Date.now() / 1000); }
function msToUnix(ms) { return Math.floor(ms / 1000); }
function tsToMs(ts) {
  if (!ts) return null;
  if (typeof ts === 'number') return ts;
  if (ts.toMillis) return ts.toMillis();
  if (ts.toDate) return ts.toDate().getTime();
  return null;
}
function pad(n) { return String(n).padStart(2, '0'); }
function formatSecondsToHHMMSS(s) {
  if (s <= 0) return '00:00:00';
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}`;
}

export function updateAllTimerElements() {
  const now = nowUnix();
  document.querySelectorAll('.timer[data-timer-id]').forEach(el => {
    const timerId = el.dataset.timerId;
    const cartItem = el.closest('.cart-item-containers') || (timerId ? document.querySelector(`.js-cart-item-container-${timerId}`) : null);
    const deleteBtn = cartItem ? cartItem.querySelector('.delete-quantity-link') : null;
    const date = cartItem ? cartItem.querySelector('.date') : null;
    const btns = cartItem ? cartItem.querySelector('.btns') : null;
    const btnss = cartItem ? cartItem.querySelector('.neon-pulse') : null;
    const options = cartItem ? cartItem.querySelector('.top') : null;
    const name = cartItem ? cartItem.querySelector('.ano') : null;
    const price = cartItem ? cartItem.querySelector('.product-price') : null;

    if (!timerId) return;

    const expiry = timersMap[timerId];
    if (typeof expiry !== 'number') {
      // Snapshot hasn't populated this timerId yet; keep current text until next tick/snapshot
      return;
    }

    const remaining = expiry - now;
    el.dataset.expiry = String(expiry);

    if (remaining <= 0) {
      el.textContent = '🚫Expired 🔒';

      if (cartItem) {
        cartItem.style.boxShadow = '0 0 15px rgb(255, 0, 0)';
        cartItem.style.borderColor = 'rgb(252, 9, 9)';
      }

      if (deleteBtn) {
        deleteBtn.textContent = 'locked';
        deleteBtn.style.backgroundColor = 'red';
        deleteBtn.disabled = true;
      }

      if (date) date.style.color = 'rgb(252, 9, 9)';
      if (options) options.style.color = 'rgb(252, 9, 9)';
      if (name) name.style.color = 'rgb(252, 9, 9)';
      if (price) price.style.color = 'rgb(252, 9, 9)';

      if (btns) {
        btns.style.setProperty('border', '1px solid rgb(233, 110, 110)', 'important');
        btns.style.setProperty('box-shadow', '0 0 10px rgba(255, 0, 0, 0.3)', 'important');
      }

      if (btnss) {
        btnss.style.setProperty('--pulse-border', '2px solid rgb(255, 0, 0)', 'important');
        btnss.style.setProperty('--pulse-shadow', '0 0 10px rgba(255, 0, 0, 0.3)', 'important');
      }
    } else {
      el.textContent = formatSecondsToHHMMSS(remaining);
      if (deleteBtn) {
        deleteBtn.style.display = '';
        deleteBtn.disabled = false;
      }
    }
  });
}

function ensureTickLoop() {
  updateAllTimerElements();
  if (tickInterval) return;
  tickInterval = setInterval(updateAllTimerElements, 1000);
}

function clearTickLoop() {
  if (tickInterval) clearInterval(tickInterval);
  tickInterval = null;
}

export function initUserTimers(auth, db) {
  const attach = () => {
    const user = auth.currentUser;
    if (!user) return;
    if (attachedForUid === user.uid) {
      ensureTickLoop();
      return;
    }

    if (unsubscribeTimers) {
      try { unsubscribeTimers(); } catch (e) {}
      unsubscribeTimers = null;
    }
    attachedForUid = user.uid;
    timersMap = {};
    clearTickLoop();

    const col = collection(db, 'users', user.uid, 'timers');
    unsubscribeTimers = onSnapshot(col, (snap) => {
      const map = {};
      snap.forEach(d => {
        const data = d.data();
        if (!data) return;
        if (typeof data.endMs === 'number') {
          map[d.id] = msToUnix(data.endMs);
          return;
        }
        const startMs = tsToMs(data.startTimestamp);
        if (!startMs) return;
        map[d.id] = msToUnix(startMs + LOCK_DURATION_MS);
      });
      timersMap = map;
      ensureTickLoop();
    }, err => console.error('[timers] onSnapshot error', err));
  };

  if (auth.currentUser) {
    attach();
    return;
  }
  const unsub = onAuthStateChanged(auth, user => {
    if (user) {
      attach();
      unsub();
    }
  });
}

export async function createTimerForCartItem(foodId, db, auth) {
  const user = auth.currentUser;
  if (!user) throw new Error('User not signed in');

  const userRef = doc(db, 'users', user.uid);
  const nowMs = Date.now();
  let timerId;

  await runTransaction(db, async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) throw new Error('User document not found');

    const userData = userSnap.data();
    const cart = [...(userData.cart || [])];
    const index = cart.findIndex(item => String(item.save) === String(foodId));
    if (index === -1) throw new Error('Food item not found in cart');

    timerId = cart[index].timerId ||
      `${String(foodId).replace(/[^\w-]/g, '_')}_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

    const timerRef = doc(db, 'users', user.uid, 'timers', timerId);
    const timerSnap = await tx.get(timerRef);

    if (!timerSnap.exists()) {
      tx.set(timerRef, {
        foodId,
        startTimestamp: serverTimestamp(),
        endMs: nowMs + LOCK_DURATION_MS,
        status: 'running'
      });
    } else {
      const data = timerSnap.data();
      const startMs = tsToMs(data.startTimestamp);
      const expiry = typeof data.endMs === 'number'
        ? data.endMs
        : (startMs ? startMs + LOCK_DURATION_MS : null);

      if (!expiry || nowMs >= expiry) {
        tx.update(timerRef, {
          startTimestamp: serverTimestamp(),
          endMs: nowMs + LOCK_DURATION_MS,
          status: 'running'
        });
      }
    }

    if (cart[index].timerId !== timerId) {
      cart[index] = { ...cart[index], timerId };
      tx.update(userRef, { cart });
    }
  });

  return timerId;
}

export async function deleteTimerDoc(timerId, db, auth) {
  const user = auth.currentUser;
  if (!user || !timerId) return;
  try {
    const ref = doc(db, 'users', user.uid, 'timers', timerId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await deleteDoc(ref);
  } catch (e) {
    console.warn('[timers] deleteTimerDoc failed', e);
  }
}