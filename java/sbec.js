
import { initUserTimers, createTimerForCartItem } from './timers.js';

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  onSnapshot,
  increment,
  runTransaction
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";
const firebaseConfig = {
  apiKey: "AIzaSyAgcibxEec8dwJb4TZuQrmeoUM3pjylrBk",
  authDomain: "food-canteen-app-77e31.firebaseapp.com",
  projectId: "food-canteen-app-77e31"
};

function hideLoading(){
  setTimeout(()=>{
    const loader = document.getElementById("loading-screen")
    if(loader) {
      loader.style.display = "none";
      loader.classList.add('hidden');
      setTimeout(()=> loader.remove(), 300)
    }
  }, 12000);
}

const he = document.querySelector('.sbec-header-right-section');
const buttons = document.querySelector('.search-button');
const cashs = document.querySelector('.cash');
const scales = matchMedia('(max-width: 730px)');
const scales1 = matchMedia('(max-width: 480px)');
const stick = document.querySelector('.stick');
const search = document.querySelector('.search-bar');

function scale (){ 
 
  if(scales.matches) buttons.addEventListener('click', funy);
  else buttons.removeEventListener('click', funy);
}
const funy = ()=>{ 
  cashs.classList.toggle('cashh');
;
  search.classList.toggle('search');
  he.classList.toggle('he');
};
scale();

function formatCount(n) {
  n = Number(n) || 0;
  if (n >= 1000000) {
    return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (n >= 1000) {
    return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  }
  return String(n);
}

const app = initializeApp(firebaseConfig);
const auth = getAuth();
const db = getFirestore(app);

// Audio helpers
function play() { try { new Audio('media/sound.mp3').play(); } catch(e){} }
function memes() { try { new Audio('media/nope.mp3').play(); } catch(e){} }

import { cart } from '../cart/cart.js';
import { food } from "../food.unit/food.js";
import { addtocart } from '../cart/cart.js';

// UI state
let dalasis = 'D';
let cash = 0;


onAuthStateChanged(auth, async (user) => {
  if (user) {
    initUserTimers(auth, db);

    cash = 0;
    updatecartquantity();
    updateCashDisplay();

    try { AOS.init(); } catch(e) {}

    const userRef = doc(db, "users", user.uid);
    const docSnap = await getDoc(userRef);
    hideLoading();

    if (docSnap.exists()) {
      const data = docSnap.data();
      cash = data.money || 0;
      updateCashDisplay();

      // load cart from firestore into local cart array
      cart.length = 0;
      if (data.cart) data.cart.forEach(item => cart.push(item));
      updatecartquantity();
    } else {
      await setDoc(userRef, { money: 0 });
      cash = 0;
      updateCashDisplay();
    }
  } else {
    window.location.href='login.html';
  }
 const idElement = document.getElementById('id');
let useruid = 'Loading...'; 
const iFElement = document.getElementById('name');
let username = 'Loading...'; 

if (user) {
  try {
    const userRef = doc(db, "users", user.uid);
    const docSnap = await getDoc(userRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
    
      useruid = data.id || "Unknown";
      username = data.name || "Anonymous"
    }
  } catch (error) {
    console.error("Error fetching user:", error);
    useruid = "Error";
    username='Error';
  }
}


idElement.innerHTML = useruid;
iFElement.innerHTML = username;
});


let foods = '';
food.forEach((eat) => {

  foods += `
  <div class="product-containers" style =' background-image: url(media/card3.jpg); background-repeat: no-repeat;
background-size: cover;'>
    <div class="product-image-containers">
      <img class="product-images" src="${eat.Image}">
    </div>
    <div class="product-names limit-text-to-2-line">${eat.name}</div>

    <div class="rating-block" style="position:relative; display:flex; margin-top:0px;margin: auto; padding-bottom: 30px">
      <img class="rating-image" src="images1/ratings/rating-0.png" data-product-id="${eat.name}" alt="rating" style="display:block; width:160px; height:auto;">
      <div class="rating-overlay" data-product-id="${eat.name}" style="position:absolute; left:0; top:0; right:0; bottom:0; cursor:pointer;"></div>
      <div class="rating-info" style="font-size:15px; position:absolute; color:blue;right: -10px; font-weight:900 ;">  <span class="rating-count">0</span></div>
    </div>

    <div class="prices data-price"><span class="dalasis">D</span>${eat.price}</div>
    <div class="like-container">
      <img class='like' src="images1/thumb-up.png">
      <div class="like-count" data-food="${eat.name}">0</div>
      <img class='dislike' src="images1/thumb-down.png">
      <div class="dislike-count" data-food="${eat.name}">0</div>
    </div>

    <div class='all' data-aos="fade-in" data-aos-offset="100" data-aos-delay="300" data-aos-duration="3000" data-aos-easing="ease-in">
      <div class='foods-names food'>About ${eat.name}</div>
      <div class='discription'>${eat.info}</div>
      <div class='discription1'><span class='spans'>Allergies 1:</span> ${eat.Allergies1}</div>
      <div class='discription1'><span class='spans'>Allergies 2:</span> ${eat.Allergies2}</div>
    </div>

    <div class="product-quantity-containers">
      <div class='inside btn neon-pulse'>info &#8595 </div>
    </div>

    <div class="product-spacer"></div>
    <div class="added-to-cart"><img src="images1/iconss/checkmark.png"> Added</div>
    <button class="add-to-cart-buttons  button-primarys js-add" data-foody="${eat.name}" data-price="${eat.price}">Order Now</button>
  </div>
  `;
});
document.querySelector('.js-food').innerHTML = foods;

document.addEventListener('click', async (e) => {
  const moneyEl = e.target.closest('.admin');
  if (!moneyEl) return;

 
  cash += 0;
   updateCashDisplay();

  
  try {
    const user = auth.currentUser;
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, { money: increment(100) });
  } catch (err) {
    console.error('Failed to update money in Firestore', err);
  }
});

function setupLiveSearchStartsWith() {
  let searchInput = document.querySelector('.search-bar');
  const mains = document.querySelector('.mains');

  if (!searchInput || searchInput.tagName !== 'INPUT') {
    searchInput = document.createElement('input');
    searchInput.id = 'liveSearch';
    searchInput.placeholder = 'Type first letters (e.g. "e")...';
    searchInput.autocomplete = 'off';
    searchInput.style.cssText =
      'width:100%;max-width:420px;padding:8px 12px;margin:12px 0;border-radius:6px;border:1px solid #ddd;font-size:15px';
    const parent = document.querySelector('.js-food')?.parentElement || document.body;
    parent.insertBefore(searchInput, document.querySelector('.js-food'));
  }

  let noResults = document.getElementById('no-search-results');
  if (!noResults) {
    noResults = document.createElement('div');
    noResults.id = 'no-search-results';
    noResults.textContent = 'No items match your search.';
    noResults.style.cssText = 'display:none;color:#666;margin:8px 0;';
    const foodList = document.querySelector('.js-food');
    if (foodList && foodList.parentNode) {
      foodList.parentNode.insertBefore(noResults, foodList.nextSibling);
    } else {
      document.body.appendChild(noResults);
    }
  }

  function debounce(fn, delay = 120) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), delay);
    };
  }

  const filterFn = () => {
    const q = (searchInput.value || '').trim().toLowerCase();
    const cards = document.querySelectorAll('.product-containers');
    let visible = 0;

    if (mains) {
      const isSmallScreen = window.innerWidth <= 320;

      if (q && isSmallScreen) {
        mains.style.marginTop = '140px';
    
      } else {
        mains.style.marginTop = '';
        mains.style.marginLeft = '';
      }
    }

    cards.forEach(card => {
      const name = (card.querySelector('.product-names')?.textContent || '').trim().toLowerCase();

      if (!q) {
        card.style.display = '';
        visible++;
        return;
      }

      const match = name.startsWith(q);
      card.style.display = match ? '' : 'none';
      if (match) visible++;
    });

    noResults.style.display = visible ? 'none' : '';
  };

  filterFn();
  searchInput.addEventListener('input', debounce(filterFn, 120));

  window.addEventListener('resize', () => {
    if (!searchInput.value.trim() && mains) {
      mains.style.marginTop = '';
      mains.style.marginLeft = '';
    }
  });
}

setupLiveSearchStartsWith();
document.querySelectorAll('.inside').forEach((of)=>{
  of.addEventListener('click', ()=>{
    const all = of.closest('.product-containers');
    const everyclick = all.querySelector('.all');
    const info = all.querySelector('.inside');
    const alls = all.querySelector('.like-container');
    if(everyclick) everyclick.classList.toggle('alls');
    if(alls) alls.classList.toggle('likee');
    if(info) info.classList.toggle('information');
  });
});

function getImageForRating(rating) {
  const idx = Math.round(rating * 10);
  const padded = String(idx).padStart(2, '0');
  return `images1/ratings/rating-${padded}.png`;
}
function attachCompositeImageRatings() {
  document.querySelectorAll('.rating-overlay').forEach(overlay => {
    const productId = overlay.dataset.productId;
    if (!productId) return;
    overlay.onclick = null;
    overlay.addEventListener('click', async (ev) => {
      const rect = overlay.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const fraction = x / rect.width;
      let step = Math.ceil(fraction * 10);
      if (step < 1) step = 1;
      if (step > 10) step = 10;
      const ratingValue = (step / 2);
      const user = auth.currentUser;
      if (!user) { alert('Please sign in to rate'); return; }
      try {
        const ratingRef = doc(db, 'foods', productId, 'ratings', user.uid);
        await setDoc(ratingRef, { rating: ratingValue, ts: Date.now() });
        const img = document.querySelector(`.rating-image[data-product-id="${productId}"]`);
        if (img) img.src = getImageForRating(ratingValue);
      } catch (err) {
        console.error('Failed to save rating', err);
        alert('Failed to save rating.');
      }
    });
  });

  document.querySelectorAll('.rating-image').forEach(img => {
    const productId = img.dataset.productId;
    if (!productId) return;
    if (img.__unsub) img.__unsub();
    const ratingsCol = collection(db, 'foods', productId, 'ratings');
    img.__unsub = onSnapshot(ratingsCol, (snap) => {
      let total = 0, count = 0;
      snap.forEach(d => {
        const r = Number(d.data().rating) || 0;
        if (r >= 0) { total += r; count++; }
      });
      const avg = count ? (total / count) : 0;
      const rounded = Math.round(avg * 2) / 2;
      img.src = getImageForRating(rounded);
      const parent = img.closest('.rating-block');
      if (parent) {
        const avgEl = parent.querySelector('.rating-avg');
        const countEl = parent.querySelector('.rating-count');
        if (avgEl) avgEl.textContent = avg ? avg.toFixed(2) : '0.00';
        if (countEl) countEl.textContent = formatCount(count);
      }
    }, err => console.error('ratings onSnapshot error', productId, err));
  });
}

/* ------- cart quantity and cash UI ---------------- */
function updatecartquantity() {
  let cartQuantity = 0;
  cart.forEach(item => cartQuantity += item.quantity);
  const qEl = document.querySelector('.js-quantity');
  if (qEl) qEl.textContent = cartQuantity;
}
function updateCashDisplay() {
  const amountEl = document.querySelector('.amount');
  const amountE2 = document.querySelector('.spans')
  if (amountEl) amountEl.innerHTML = `${dalasis}${cash.toLocaleString()}`
   if (amountE2) amountE2.innerHTML = `${dalasis}${cash.toLocaleString()}`
  ;
}

/* ---------------- save cart---- */
async function saveCartToFirestore() {
  const user = auth.currentUser;
  if (!user) return;
  const userRef = doc(db, 'users', user.uid);
  await updateDoc(userRef, { cart: cart });
}

async function attachTimerToLastCartItem(foodId) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const arr = Array.isArray(data.cart) ? data.cart.slice() : [];

    // find the first matching item without timerId
    const idx = arr.findIndex(it => it.save === foodId && !it.timerId);
    if (idx === -1) {
      // fallback: try local cart
      const localIdx = cart.findIndex(it => it.save === foodId && !it.timerId);
      if (localIdx !== -1) {
        const timerId = await createTimerForCartItem(foodId, db, auth);
        cart[localIdx].timerId = timerId;
        await updateDoc(userRef, { cart: cart });
        console.log('[sbec] attached timer (fallback-local) ', timerId, 'to local cart item', foodId);
      }
      return;
    }

    // create timer doc
    const timerId = await createTimerForCartItem(foodId, db, auth);
    arr[idx].timerId = timerId;

    // write back newer cart to Firestore
    await setDoc(userRef, { cart: arr }, { merge: true });

    // update local cart for immediate UI consistency
    const localIndex = cart.findIndex(it => it.save === foodId && !it.timerId);
    if (localIndex !== -1) cart[localIndex].timerId = timerId;

    console.log('[sbec] attached timer', timerId, 'to cart item', foodId);
  } catch (e) {
    console.error('[sbec] attachTimerToLastCartItem failed', e);
  }
}

document.querySelectorAll('.js-add').forEach(button => {
  button.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const foodId = btn.dataset.foody;         // string id (eat.name)
    const price = parseInt(btn.dataset.price);

    if (isNaN(price) || !foodId) {
      console.warn('Invalid add-to-cart button data', btn);
      return;
    }

    if (cash < price) {
      memes();
     
      return;
    }

    const parent = btn.closest('.product-containers');
    if (parent) {
      const addMark = parent.querySelector('.added-to-cart');
      if (addMark) {
        addMark.classList.add('added-to-cart-visible');
        setTimeout(()=> addMark.classList.remove('added-to-cart-visible'), 600);
      }
    }

    play();

    try {
      addtocart(foodId, price);
      cash -= price;
      await saveCartToFirestore();

      try {
        await attachTimerToLastCartItem(foodId);
      } catch (err) {
        console.error('attachTimerToLastCartItem error', err);
      }

      updatecartquantity();
      updateCashDisplay();

      const user = auth.currentUser;
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, { money: cash });
      }
    } catch (err) {
      console.error('Failed to add to cart', err);
      alert('Failed to add to cart. Try again.');
    }
  });
});


function setupRealtimeListeners() {
  const foodsRef = collection(db, "foods");
  onSnapshot(foodsRef, snapshot => {
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      const name = data.name;
      const likeEl = document.querySelector(`.like-count[data-food="${name}"]`);
      const dislikeEl = document.querySelector(`.dislike-count[data-food="${name}"]`);
      const likeVal = Number(data.likeCount) || 0;
      const dislikeVal = Number(data.dislikeCount) || 0;
      if (likeEl) likeEl.textContent = formatCount(likeVal);
      if (dislikeEl) dislikeEl.textContent = formatCount(dislikeVal);
    });
  }, err => console.error('foods onSnapshot error', err));
}

/* ---------------- click handlers (likes/dislikes) ---------------- */
function setupClickHandlers() {
  document.body.addEventListener('click', async (e) => {

    const user = auth.currentUser;

    let field = null;

    if (e.target.classList.contains('like')) {
      field = 'likeCount';
    } else if (e.target.classList.contains('dislike')) {
      field = 'dislikeCount';
    } else {
      return;
    }

    if (!user) {
      alert('Please sign in to react.');
      return;
    }

    const container = e.target.closest('.product-containers');
    if (!container) return;

    const countElement = container.querySelector(
      field === 'likeCount' ? '.like-count' : '.dislike-count'
    );

    const name = countElement?.dataset.food;
    if (!name) return;

    const ref = doc(db, "foods", name);

    try {

      await runTransaction(db, async (transaction) => {

        const snap = await transaction.get(ref);

        const data = snap.exists() ? snap.data() : {};

        const likedBy = new Set(
          Array.isArray(data.likedBy) ? data.likedBy : []
        );

        const dislikedBy = new Set(
          Array.isArray(data.dislikedBy) ? data.dislikedBy : []
        );

        const selected = field === 'likeCount'
          ? likedBy
          : dislikedBy;

        const opposite = field === 'likeCount'
          ? dislikedBy
          : likedBy;

      
        if (selected.has(user.uid)) {

          selected.delete(user.uid);

        } else {

         
          opposite.delete(user.uid);

          selected.add(user.uid);

        }

        const newLikedBy = [...likedBy];
        const newDislikedBy = [...dislikedBy];

        const updates = {
          name: name,
          likedBy: newLikedBy,
          dislikedBy: newDislikedBy,
          likeCount: newLikedBy.length,
          dislikeCount: newDislikedBy.length
        };

        if (snap.exists()) {
          transaction.update(ref, updates);
        } else {
          transaction.set(ref, updates);
        }

      });

    } catch (err) {

      console.error('Failed to update reaction:', err);
      alert('Could not update your reaction. Please try again.');

    }

  });
}

document.addEventListener("DOMContentLoaded", () => {
  setupRealtimeListeners();
  setupClickHandlers();

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      signOut(auth).then(() => {
        localStorage.removeItem("cart");
        window.location.href = "login.html";
      }).catch((error) => {
        console.error("Logout failed:", error);
        alert("Logout failed 😔");
      });
    });
  }

  attachCompositeImageRatings();
});

document.querySelector('.stick')?.addEventListener('click', () =>{
  const hope = document.querySelector('.amount');
  const hopes = document.getElementById('logoutBtn');
  const hoping = document.querySelector('.info');
  let peak = 'un-stick';
  let peaks = 'stick-up';
  const el = document.querySelector('.stick');
  if (el) el.textContent = `${peak}`;
  hope?.classList.toggle('amounts');
  hope?.classList.toggle('.amount');
  hopes?.classList.toggle('logs');
  hopes?.classList.toggle('.logoutBtn');
  hoping?.classList.toggle('infos');
  hoping?.classList.toggle('.info');
});
function user(){

}


