import {
  db, collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, setDoc
} from './firebase.js';
import { getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 🔒 চ্যাটরুমের একমাত্র গোপন আইডি
const chatRoomId = "secret_secure_private_room_2026";

// 👥 দুজনের জন্য দুটি সম্পূর্ণ আলাদা গোপন পিন (PIN)
const PIN_USER_ONE = "01609"; // Mohammad Sanwar
const PIN_USER_TWO = "861155"; // Mayaboti

// ব্রাউজারের মেমোরিতে সাময়িক ডাটা রাখার ভেরিয়েবল
let currentUserPIN = null;
let currentUserName = null;
let replyText = "";
let currentSelectedMsgId = null;

/* ==========================================================================
   ১. সম্পূর্ণ নিরাপদ পিন লগইন সিস্টেম
   ========================================================================== */
window.loginWithKey = function() {
  try {
    const pinInput = document.getElementById('accessPassword');
    if (!pinInput) return;
    
    const enteredPIN = pinInput.value.trim();
    if (!enteredPIN) return alert("দয়া করে আপনার গোপন পিনটি দিন!");

    if (enteredPIN === PIN_USER_ONE) {
      currentUserName = "Mohammad Sanwar";
      currentUserPIN = PIN_USER_ONE;
    } else if (enteredPIN === PIN_USER_TWO) {
      currentUserName = "Mayaboti";
      currentUserPIN = PIN_USER_TWO;
    } else {
      return alert("ভুল পিন! প্রবেশাধিকার নিষিদ্ধ।");
    }

    sessionStorage.setItem('secure_session_token', btoa(currentUserPIN));
    sessionStorage.setItem('secure_session_user', currentUserName);

    pinInput.value = "";
    // হিস্ট্রিতে লগইন স্টেট না রেখে সরাসরি চ্যাট পেজে যাওয়া
    window.location.replace('chat.html');
  } catch (err) {
    console.error("লগইন এরর:", err);
  }
};

window.handleSecretLogin = function(enteredPIN) {
  try {
    if (enteredPIN === PIN_USER_ONE) {
      currentUserName = "Mohammad Sanwar";
      currentUserPIN = PIN_USER_ONE;
    } else if (enteredPIN === PIN_USER_TWO) {
      currentUserName = "Mayaboti";
      currentUserPIN = PIN_USER_TWO;
    } else {
      return alert("ভুল পিন! প্রবেশাধিকার নিষিদ্ধ।");
    }
    sessionStorage.setItem('secure_session_token', btoa(currentUserPIN));
    sessionStorage.setItem('secure_session_user', currentUserName);
    window.location.replace('chat.html');
  } catch (err) {
    console.error("সিক্রেট লগইন এরর:", err);
  }
};

// পেজ লোড হওয়ার সময় সেশন চেক ও ইউজারনেম সেট করা
function checkSessionSecurity() {
  try {
    const token = sessionStorage.getItem('secure_session_token');
    const user = sessionStorage.getItem('secure_session_user');

    if (window.location.pathname.includes('chat.html')) {
      if (!token || !user) {
        clearSessionAndRedirect();
        return;
      }
      
      currentUserPIN = atob(token);
      currentUserName = user;
      
      const partnerName = (currentUserName === "Mohammad Sanwar") ? "Mayaboti" : "Mohammad Sanwar";
      const titleEl = document.getElementById('chatWithTitle') || document.getElementById('userName') || document.getElementById('partnerName');
      if (titleEl) {
        titleEl.innerText = partnerName;
      }

      setTimeout(() => {
        try { updateLiveStatus(true); } catch (e) {}
        try { listenPartnerStatus(); } catch (e) {}
        try { loadPrivateChatMessages(); } catch (e) {}
      }, 100);

    } else {
      const pinInput = document.getElementById('accessPassword');
      if (pinInput) {
        pinInput.setAttribute('autocomplete', 'off');
        pinInput.value = "";
      }
    }
  } catch (error) {
    console.error("সেশন চেক এরর:", error);
  }
}

// সেশন ও স্ক্রিন সম্পূর্ণ পরিষ্কার করে রিডাইরেক্ট (replace ব্যবহার করা হয়েছে)
function clearSessionAndRedirect() {
  try { updateLiveStatus(false); } catch (e) {}
  sessionStorage.clear();
  const box = document.getElementById('actualMessages');
  if (box) box.innerHTML = "";
  if (window.location.pathname.includes('chat.html')) {
    window.location.replace('index.html');
  }
}

window.logout = function() {
  clearSessionAndRedirect();
};

/* ==========================================================================
   ২. অটো-লগআউট এবং ব্যাক বাটন (BFCache) ব্লকার
   ========================================================================== */
function handleUltraSecurityLogout() {
  if (window.location.pathname.includes('chat.html')) {
    try { updateLiveStatus(false); } catch (e) {}
    sessionStorage.clear();
    const box = document.getElementById('actualMessages');
    if (box) box.innerHTML = "";
    window.location.replace('index.html');
  }
}

// ব্যাক বাটন চেপে পেজে ফিরলে ক্যাশ থেকে পুরনো বা ডিলিট করা মেসেজ দেখানো বন্ধ করবে
window.addEventListener('pageshow', (event) => {
  if (window.location.pathname.includes('chat.html')) {
    if (event.persisted || !sessionStorage.getItem('secure_session_token')) {
      const box = document.getElementById('actualMessages');
      if (box) box.innerHTML = "";
      window.location.replace('index.html');
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    handleUltraSecurityLogout();
  }
});

window.addEventListener('pagehide', handleUltraSecurityLogout);
window.addEventListener('beforeunload', handleUltraSecurityLogout);
window.addEventListener('unload', handleUltraSecurityLogout);

/* ==========================================================================
   ৩. স্ট্যাটাস এবং চ্যাটরুম লজিক
   ========================================================================== */
async function updateLiveStatus(isOnline) {
  if (!currentUserName || !db) return;
  try {
    const userRef = doc(db, "users", currentUserName);
    await setDoc(userRef, { 
      online: isOnline, 
      typing: false,
      lastActive: serverTimestamp() 
    }, { merge: true });
  } catch (e) {}
}

function timeAgo(timestamp) {
  if (!timestamp) return "offline";
  try {
    const now = new Date();
    const past = timestamp.toDate();
    const seconds = Math.floor((now - past) / 1000);
    
    if (seconds < 60) return "Active just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `Last active: ${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Last active: ${hours}h ago`;
    
    return `Last active: ${past.toLocaleDateString([], {day: 'numeric', month: 'short'})}`;
  } catch (e) {
    return "offline";
  }
}

function listenPartnerStatus() {
  if (!db || !currentUserName) return;
  const partnerName = (currentUserName === "Mohammad Sanwar") ? "Mayaboti" : "Mohammad Sanwar";
  try {
    onSnapshot(doc(db, "users", partnerName), (snap) => {
      const statusEl = document.getElementById('status');
      if (snap.exists() && statusEl) {
        const data = snap.data();
        if (data.typing) {
          statusEl.innerText = "typing...";
        } else if (data.online) {
          statusEl.innerText = "online";
        } else {
          statusEl.innerText = timeAgo(data.lastActive);
        }
      }
    });
  } catch (e) {}
}

/* ==========================================================================
   ৪. চ্যাট মেসেজিং ও রিয়েলটাইম ডিসপ্লে
   ========================================================================== */
function loadPrivateChatMessages() {
  if (!chatRoomId || !db) return;
  try {
    const q = query(collection(db, 'rooms', chatRoomId, 'messages'), orderBy('time'));
    
    onSnapshot(q, (snap) => {
      const box = document.getElementById('actualMessages');
      if (!box) return;
      box.innerHTML = "";

      snap.forEach((d) => {
        const data = d.data();
        const msgId = d.id;

        if (data.sender !== currentUserName && !data.seen) {
          try {
            updateDoc(doc(db, 'rooms', chatRoomId, 'messages', msgId), { seen: true });
          } catch (e) {}
        }

        let div = document.createElement('div');
        div.id = `msg-${msgId}`; // তাৎক্ষণিক ডিলিটের সুবিধার জন্য ইউনিক আইডি
        const isMe = data.sender === currentUserName;
        div.className = isMe ? "message me" : "message other";

        let replyHTML = data.reply ? `<div class="inside-reply">↪ ${data.reply}</div>` : "";
        let reactionHTML = data.reaction ? `<div class="badge-reaction">${data.reaction}</div>` : "";
        let tickStatus = data.seen ? `<span class="seen-blue">✓✓</span>` : `<span>✓✓</span>`;
        if (!isMe) tickStatus = "";

        let dateTimeString = "";
        if (data.time) {
          try {
            const msgDate = data.time.toDate();
            dateTimeString = msgDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          } catch (e) {}
        }

        const safeText = (data.text || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, '\\"');

        div.innerHTML = `
          ${replyHTML}
          <div>${data.text || ""}</div>
          <div class="action-links">
            <span style="cursor:pointer;" onclick="window.triggerReply('${safeText}')">Reply</span> | 
            <span style="cursor:pointer;" onclick="window.triggerReactionBox('${msgId}')">React</span> | 
            <span style="color:#ef5350; cursor:pointer;" onclick="window.deleteTargetMsg('${msgId}')">Delete</span>
          </div>
          ${reactionHTML}
          <div class="meta-data">${dateTimeString} ${tickStatus}</div>
        `;
        box.appendChild(div);
      });
      
      const mainArea = document.getElementById('messages');
      if (mainArea) mainArea.scrollTop = mainArea.scrollHeight;
    });
  } catch (error) {
    console.error("মেসেজ লোড এরর:", error);
  }
}

window.sendMessage = async function() {
  try {
    const input = document.getElementById('messageInput');
    if (!input) return;
    const messageText = input.value.trim();
    if (!messageText || !chatRoomId || !currentUserName || !db) return;

    await addDoc(collection(db, 'rooms', chatRoomId, 'messages'), {
      text: messageText,
      sender: currentUserName,
      reply: replyText || "",
      seen: false,
      time: serverTimestamp()
    });
    
    input.value = "";
    replyText = "";
    
    const typingIndicator = document.getElementById('typing');
    if (typingIndicator) typingIndicator.innerText = "";
    
    await updateDoc(doc(db, "users", currentUserName), { typing: false });
  } catch (error) {
    console.error("মেসেজ পাঠাতে সমস্যা:", error);
  }
};

let typingTimer;
window.emitTyping = function() {
  if (!currentUserName || !db) return;
  try {
    updateDoc(doc(db, "users", currentUserName), { typing: true });
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (currentUserName) updateDoc(doc(db, "users", currentUserName), { typing: false });
    }, 1500);
  } catch (e) {}
};

window.triggerReply = function(text) { 
  replyText = text; 
  const typingIndicator = document.getElementById('typing');
  if (typingIndicator) typingIndicator.innerText = "Replying to: " + text; 
};

window.triggerReactionBox = function(msgId) { 
  currentSelectedMsgId = msgId; 
  const menu = document.getElementById('emojiMenu');
  if (menu) menu.style.display = 'flex'; 
};

window.appendEmoji = async function(emoji) { 
  if (currentSelectedMsgId && db) { 
    try {
      await updateDoc(doc(db, 'rooms', chatRoomId, 'messages', currentSelectedMsgId), { reaction: emoji }); 
    } catch (e) {}
  } 
  const menu = document.getElementById('emojiMenu');
  if (menu) menu.style.display = 'none'; 
};

window.toggleEmojiMenu = function() { 
  const menu = document.getElementById('emojiMenu'); 
  if (menu) menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex'; 
};

/* ==========================================================================
   ৫. সম্পূর্ণ নিরাপদ ডিলিট ও অল ক্লিয়ার (ব্যাকআপ ছাড়া স্থায়ীভাবে মুছে যাবে)
   ========================================================================== */
window.deleteTargetMsg = async function(msgId) {
  if (!chatRoomId || !db) return;
  if (confirm("আপনি কি এই মেসেজটি ডিলিট করতে চান?")) {
    try {
      // স্ক্রিন থেকেও সাথে সাথে ওই মেসেজটি সরিয়ে ফেলা
      const msgEl = document.getElementById(`msg-${msgId}`);
      if (msgEl) msgEl.remove();

      // ডাটাবেজ থেকে স্থায়ীভাবে ডিলিট
      await deleteDoc(doc(db, 'rooms', chatRoomId, 'messages', msgId));
    } catch (error) {
      console.error("ডিলিট এরর:", error);
    }
  }
};

window.clearAllMessages = async function() {
  if (!chatRoomId || !db) return;
  if (confirm("আপনি কি নিশ্চিত যে সম্পূর্ণ চ্যাটরুম খালি করতে চান?")) {
    try {
      // স্ক্রিন সাথে সাথে খালি করে দেওয়া
      const box = document.getElementById('actualMessages');
      if (box) box.innerHTML = "";

      const snap = await getDocs(collection(db, 'rooms', chatRoomId, 'messages'));
      for (const m of snap.docs) {
        await deleteDoc(doc(db, 'rooms', chatRoomId, 'messages', m.id));
      }
    } catch (error) {
      console.error("অল ক্লিয়ার এরর:", error);
    }
  }
};

checkSessionSecurity();
