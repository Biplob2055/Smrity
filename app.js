// ১. রিডাইরেক্ট করার সময় href এর বদলে replace ব্যবহার করুন
function clearSessionAndRedirect() {
  try { updateLiveStatus(false); } catch (e) {}
  sessionStorage.clear();
  const box = document.getElementById('actualMessages');
  if (box) box.innerHTML = ""; // সাথে সাথে স্ক্রিন খালি করে দেবে
  if (window.location.pathname.includes('chat.html')) {
    window.location.replace('index.html');
  }
}

// ২. ব্যাক বাটন চাপলে ক্যাশ থেকে পুরনো মেসেজ দেখানো বন্ধ করতে (BFCache Block)
window.addEventListener('pageshow', (event) => {
  if (event.persisted || !sessionStorage.getItem('secure_session_token')) {
    const box = document.getElementById('actualMessages');
    if (box) box.innerHTML = "";
    if (window.location.pathname.includes('chat.html')) {
      window.location.replace('index.html');
    }
  }
});

// ৩. মেসেজ ডিলিট করার সময় ডাটাবেজ থেকে ডিলিট হওয়ার পাশাপাশি স্ক্রিন থেকেও সাথে সাথে মুছে ফেলা
window.deleteTargetMsg = async function(msgId) {
  if (!chatRoomId || !db) return;
  if (confirm("আপনি কি এই মেসেজটি ডিলিট করতে চান?")) {
    try {
      await deleteDoc(doc(db, 'rooms', chatRoomId, 'messages', msgId));
      // UI থেকেও তাৎক্ষণিক মুছে ফেলা
      const box = document.getElementById('actualMessages');
      if (box) box.innerHTML = "";
    } catch (error) {
      console.error(error);
    }
  }
};
