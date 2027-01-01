
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { firebaseConfig, ADMIN_UID } from "./firebase.js";

// ==========================================
// 1. BASIC SETUP
// ==========================================

const $ = selector => document.querySelector(selector);

const screens = [
  "intro", "about", "cake", "quiz",
  "letter", "notes", "end"
];

let currentScreen = "intro";
let app = null;
let auth = null;
let db = null;
let currentUser = null;
let firebaseInitialized = false;
let toastTimer = null;
let authReady = false;

const isAdmin = () =>
  Boolean(currentUser && currentUser.uid === ADMIN_UID);

// ==========================================
// 2. TOAST & EFFECTS
// ==========================================

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.hidden = false;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3600);
}

function confetti() {
  const bits = ["💗", "🎀", "✨", "🌸", "🧁", "♡", "🦢"];

  for (let i = 0; i < 30; i++) {
    const el = document.createElement("span");
    el.className = "spark";
    el.textContent = bits[Math.floor(Math.random() * bits.length)];

    Object.assign(el.style, {
      position: "fixed",
      left: Math.random() * 100 + "vw",
      top: (55 + Math.random() * 35) + "vh",
      zIndex: 40,
      pointerEvents: "none",
      fontSize: "1.35rem",
      transition: "transform 1.7s ease, opacity 1.7s"
    });

    document.body.append(el);

    requestAnimationFrame(() => {
      el.style.transform =
        `translateY(-${120 + Math.random() * 130}px) rotate(${Math.random() * 100 - 50}deg)`;
      el.style.opacity = "0";
    });

    setTimeout(() => el.remove(), 1800);
  }
}

// ==========================================
// 3. NAVIGATION
// ==========================================

function goTo(name) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  const target = $("#screen-" + name);
  if (!target) return;

  target.classList.add("active");
  currentScreen = name;

  const isIntro = name === "intro";
  $("#topbar").hidden = isIntro || name === "admin";

  if (!isIntro && name !== "admin") {
    const index = screens.indexOf(name);
    $("#pageIndicator").textContent =
      `${String(index + 1).padStart(2, "0")} / 07`;
  }

  window.scrollTo({ top: 0, behavior: "instant" });
}

function nextScreen() {
  const index = screens.indexOf(currentScreen);
  if (index >= 0 && index < screens.length - 1) {
    goTo(screens[index + 1]);
  }
}

function prevScreen() {
  const index = screens.indexOf(currentScreen);
  if (index > 0) goTo(screens[index - 1]);
}

document.querySelectorAll("[data-next]").forEach(button => {
  button.addEventListener("click", nextScreen);
});

document.querySelectorAll("[data-prev]").forEach(button => {
  button.addEventListener("click", prevScreen);
});

$("#openGift").addEventListener("click", () => {
  $("#gift").classList.add("gift-opening");
  confetti();
  setTimeout(() => goTo("about"), 650);
});

$("#restart").addEventListener("click", () => goTo("intro"));

// ==========================================
// 4. CAKE
// ==========================================

$("#blow").addEventListener("click", () => {
  $("#flames").hidden = true;
  $("#wishResult").hidden = false;
  $("#blow").disabled = true;
  $("#blow").textContent = "WISH SENT ♡";
  confetti();
});

// ==========================================
// 5. QUIZ
// ==========================================

const quiz = [
  ["Màu sắc yêu thích của Nhiii là gì?", ["Màu xanh dương", "Màu hằm", "Màu đỏ", "Màu trắng"], [1]],
  ["Món ăn yêu thích của Nhiii là gì?", ["Matcha", "Chocomint", "Dâu tây", "Chocolate"], [1]],
  ["Sở thích của Nhiii là gì?", ["Vẽ tranh", "Chụp ảnh", "Làm bánh", "Chơi game"], [2]],
  ['Ai là "vợ" Nhiii?', ["Jeong Woojin", "You", "Một con mều", "Bí mật quốc gia"], [0, 1]],
  ["Năm nay Nhiii bước sang tuổi bao nhiêu?", ["14", "15", "16", "17"], [2]],
  ["Website sinh nhật của Nhiii mang phong cách nào?", ["Cool ngầu màu đen", "Hồng pastel công chúa", "Vintage nâu be", "Tối giản trắng đen"], [1]],
  ["Nhiii thuộc team nào?", ["Chỉ thích mèo 🐱", "Chỉ thích chó 🐶", "Thích cả hai", "Không thích thú cưng"], [2]],
  ["Điều gì dễ khiến Nhiii vui nhất?", ["Được tặng quà", "Được khen đáng yêu", "Được ăn món mình thích", "Được mọi người quan tâm"], [3]],
  ["Biệt danh đặc biệt được chọn để xuất hiện trên website là gì?", ["🎀", "🎂", "🧸", "👑"], [1]],
  ["Muốn trở thành fan cứng của Nhiii thì mọi người cần làm gì?", ["Chúc mừng sinh nhật Nhiii", "Gửi lời nhắn đáng yêu", "Quan tâm đến Nhiii", "Tất cả những điều trên"], [3]],
  ["Nhiii thường có kiểu tính cách nào?", ["Hướng ngoại", "Hướng nội", "Lúc hướng nội lúc hướng ngoại", "Một con ngừi khó đoán"], [1]],
  ["Nếu có một ngày rảnh hoàn toàn, Nhiii sẽ chọn gì?", ["Làm bánh cả ngày", "Xem phim và ăn vặt", "Đi chơi với bạn", "Nằm chill ở nhà"], [2]],
  ["Nhiii thích kiểu quà sinh nhật nào?", ["Thư viết tay", "Thú bông", "Đồ handmade", "Bất ngờ gì cũng thích"], [3]],
  ["Một điều mọi người nghĩ Nhiii không thể thiếu mỗi ngày là gì?", ["Điện thoại", "Âm nhạc", "Đồ ăn ngon", "Giấc ngủ"], [2]],
  ["Nếu được đi du lịch, mọi người nghĩ Nhiii muốn đi đâu?", ["Hàn Quốc", "Nhật Bản", "Trung Quốc", "Đi đâu cũng được miễn vui"], [3]]
];

let qIndex = 0;
let score = 0;
let answered = false;

function renderQuestion() {
  answered = false;

  const q = quiz[qIndex];

  $("#qCount").textContent = `Câu ${qIndex + 1} / ${quiz.length}`;
  $("#quizBar").style.width = `${qIndex / quiz.length * 100}%`;
  $("#questionText").textContent = q[0];
  $("#answers").replaceChildren();
  $("#feedback").textContent = "";
  $("#nextQuestion").hidden = true;
  $("#scoreResult").hidden = true;

  q[1].forEach((answer, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${"ABCD"[i]}. ${answer}`;

    button.addEventListener("click", () => {
      if (answered) return;

      answered = true;
      const correct = q[2].includes(i);

      if (correct) score++;

      $("#feedback").textContent = correct
        ? "YAYYY, chính xác rồiii!! 💗"
        : "Hihi, tiếc xíu nhaaa 😼";

      [...$("#answers").children].forEach((el, j) => {
        if (q[2].includes(j)) {
          el.classList.add("correct");
        } else if (j === i) {
          el.classList.add("wrong");
        }
        el.disabled = true;
      });

      $("#nextQuestion").hidden = false;
    });

    $("#answers").append(button);
  });
}

function finishQuiz() {
  $("#questionText").textContent = "";
  $("#answers").replaceChildren();
  $("#nextQuestion").hidden = true;
  $("#quizBar").style.width = "100%";
  $("#qCount").textContent = "FINISHED ♡";

  let message;

  if (score <= 3) {
    message = "Hmmm, có vẻ mọi người cần tìm hiểu Nhiii thêm ồiii =)))";
  } else if (score <= 6) {
    message = "Cũng biết kha khá về tuii đấy nháaa 😼";
  } else if (score <= 9) {
    message = "Ủa alo, sao hiểu tui dữ vậyyy 🙀";
  } else if (score <= 14) {
    message = "CHÍNH THỨC LÀ FAN CỨNG CỦA NHIII! Xin tặng bạn một chiếc vương miện công chúaaa 👑";
  } else {
    message = "Bộ thíc tui hay gì mò hỉu tui hơn cả tui nữa daa😽";
  }

  const result = $("#scoreResult");
  result.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = `Bạn được ${score}/15 điểm 💗`;

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  const replay = document.createElement("button");
  replay.className = "soft";
  replay.type = "button";
  replay.textContent = "CHƠI LẠI ♡";

  replay.addEventListener("click", () => {
    qIndex = 0;
    score = 0;
    renderQuestion();
  });

  result.append(heading, paragraph, replay);
  result.hidden = false;
}

$("#nextQuestion").addEventListener("click", () => {
  qIndex++;

  if (qIndex < quiz.length) {
    renderQuestion();
  } else {
    finishQuiz();
  }
});

renderQuestion();

// ==========================================
// 6. FIREBASE
// ==========================================

function firebaseReady() {
  return Boolean(
    firebaseConfig?.apiKey &&
    firebaseConfig?.projectId &&
    firebaseConfig?.appId &&
    ADMIN_UID
  );
}

function initFirebase() {
  if (firebaseInitialized) return true;

  if (!firebaseReady()) {
    $("#firebaseNotice").textContent =
      "Firebase chưa được cấu hình đầy đủ nha 💗";
    return false;
  }

  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    firebaseInitialized = true;

    $("#firebaseNotice").textContent =
      "Đã kết nối Firebase 💗";

    onAuthStateChanged(auth, async user => {
      currentUser = user;
      authReady = true;

      updateVisitorUI();
      updateAdminUI();

      await loadPublicLetters();

      if (isAdmin()) {
        await loadPrivateLetters();
      } else {
        $("#privateLetters").replaceChildren();
      }
    });

    return true;
  } catch (error) {
    console.error("Firebase initialization:", error);
    $("#firebaseNotice").textContent =
      "Không thể kết nối Firebase. Kiểm tra firebase.js nha 💗";
    return false;
  }
}

// ==========================================
// 7. VISITOR AUTH UI
// ==========================================

function createVisitorAuthUI() {
  if ($("#visitorAuth")) return;

  const panel = document.createElement("section");
  panel.id = "visitorAuth";
  panel.className = "visitor-auth";

  const title = document.createElement("div");
  title.className = "center";

  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "♡ YOUR LITTLE ACCOUNT ♡";

  const heading = document.createElement("h3");
  heading.textContent = "Đăng nhập để gửi thư 💌";

  const description = document.createElement("p");
  description.id = "visitorAuthMessage";
  description.textContent =
    "Đăng nhập hoặc tạo tài khoản để gửi lời chúc đến Nhiii nhaaa.";

  title.append(eyebrow, heading, description);

  const fields = document.createElement("div");
  fields.id = "visitorAuthFields";

  const emailLabel = document.createElement("label");
  emailLabel.htmlFor = "visitorEmail";
  emailLabel.textContent = "Email";

  const email = document.createElement("input");
  email.id = "visitorEmail";
  email.type = "email";
  email.autocomplete = "email";
  email.placeholder = "Nhập email của bạn...";

  const passwordLabel = document.createElement("label");
  passwordLabel.htmlFor = "visitorPassword";
  passwordLabel.textContent = "Mật khẩu";

  const password = document.createElement("input");
  password.id = "visitorPassword";
  password.type = "password";
  password.autocomplete = "current-password";
  password.minLength = 6;
  password.placeholder = "Ít nhất 6 ký tự...";

  const login = document.createElement("button");
  login.className = "primary full";
  login.type = "button";
  login.id = "visitorLogin";
  login.textContent = "LOG IN ♡";

  const register = document.createElement("button");
  register.className = "soft full";
  register.type = "button";
  register.id = "visitorRegister";
  register.textContent = "CREATE ACCOUNT 🎀";

  fields.append(
    emailLabel, email, passwordLabel, password,
    login, register
  );

  const loggedIn = document.createElement("div");
  loggedIn.id = "visitorLoggedIn";
  loggedIn.hidden = true;

  const accountName = document.createElement("p");
  accountName.id = "visitorAccountName";

  const logout = document.createElement("button");
  logout.className = "soft full";
  logout.type = "button";
  logout.id = "visitorLogout";
  logout.textContent = "LOG OUT";

  loggedIn.append(accountName, logout);

  const status = document.createElement("p");
  status.className = "feedback";
  status.id = "visitorAuthStatus";
  status.setAttribute("aria-live", "polite");

  panel.append(title, fields, loggedIn, status);

  $("#letterForm").parentElement.insertBefore(
    panel,
    $("#letterForm")
  );

  login.addEventListener("click", visitorLogin);
  register.addEventListener("click", visitorRegister);

  logout.addEventListener("click", async () => {
    try {
      await signOut(auth);
      $("#visitorAuthStatus").textContent = "Đã đăng xuất 💗";
    } catch (error) {
      showToast("Chưa thể đăng xuất. Thử lại nha.");
    }
  });
}

function updateVisitorUI() {
  if (!$("#visitorAuth")) return;

  const loggedIn = Boolean(currentUser);

  $("#visitorAuthFields").hidden = loggedIn;
  $("#visitorLoggedIn").hidden = !loggedIn;

  $("#visitorAuthMessage").textContent = isAdmin()
    ? "Bạn đang đăng nhập bằng tài khoản quản trị."
    : loggedIn
      ? "Bạn đã đăng nhập. Có thể gửi thư cho Nhiii rồi đó 💗"
      : "Hãy đăng nhập hoặc tạo tài khoản để gửi lời chúc nhaaa.";

  if (loggedIn) {
    $("#visitorAccountName").textContent = isAdmin()
      ? "🔐 ADMIN ACCOUNT"
      : "💗 Đã đăng nhập: " + (currentUser.email || "Tài khoản");
  }

  const fields = $("#letterForm").querySelectorAll(
    "#nickname, #message, #sticker, input[name='visibility'], #sendLetter"
  );

  fields.forEach(field => {
    field.disabled = !loggedIn;
  });
}

async function visitorLogin() {
  if (!initFirebase()) return;

  const email = $("#visitorEmail").value.trim();
  const password = $("#visitorPassword").value;

  if (!email || !password) {
    $("#visitorAuthStatus").textContent =
      "Nhập email và mật khẩu nha 💗";
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    $("#visitorAuthStatus").textContent =
      "Đăng nhập thành công! 🎀";
    showToast("Chào mừng bạn quay trở lại 💗");
  } catch (error) {
    console.error(error);
    $("#visitorAuthStatus").textContent =
      "Đăng nhập thất bại. Kiểm tra email và mật khẩu nha.";
  }
}

async function visitorRegister() {
  if (!initFirebase()) return;

  const email = $("#visitorEmail").value.trim();
  const password = $("#visitorPassword").value;

  if (!email || !password) {
    $("#visitorAuthStatus").textContent =
      "Nhập email và mật khẩu nha 💗";
    return;
  }

  if (password.length < 6) {
    $("#visitorAuthStatus").textContent =
      "Mật khẩu cần có ít nhất 6 ký tự nha.";
    return;
  }

  try {
    await createUserWithEmailAndPassword(auth, email, password);
    $("#visitorAuthStatus").textContent =
      "Tạo tài khoản thành công! 🎀";
    showToast("Tài khoản đã được tạo 💗");
  } catch (error) {
    console.error(error);

    $("#visitorAuthStatus").textContent =
      error.code === "auth/email-already-in-use"
        ? "Email này đã có tài khoản. Hãy đăng nhập nhé."
        : "Chưa tạo được tài khoản. Kiểm tra lại thông tin nha.";
  }
}

// ==========================================
// 8. LETTER CARDS
// ==========================================

function makeLetterCard(data, privateMode = false) {
  const card = document.createElement("article");
  card.className = "letter-card";

  const title = document.createElement("b");
  title.textContent = `${data.nickname || "Một người bạn"} ${data.sticker || "💗"}`;

  const message = document.createElement("p");
  message.className = "letter-message";
  message.textContent = data.message || "";

  if (privateMode) {
    card.classList.add("open");
    card.append(title, message);
    return card;
  }

  const tease = document.createElement("div");
  tease.className = "letter-tease";

  const sticker = document.createElement("div");
  sticker.className = "letter-sticker";
  sticker.textContent = data.sticker || "💌";

  const name = document.createElement("b");
  name.textContent = data.nickname || "Một người bạn";

  const hint = document.createElement("p");
  hint.className = "tiny";
  hint.textContent = "Bấm để mở thiệp 💌";

  const sign = document.createElement("span");
  sign.className = "tiny";
  sign.textContent = "A little love note for Nhiii ♡";

  tease.append(sticker, name, hint);
  card.append(tease, title, message, sign);

  card.addEventListener("click", () => {
    card.classList.toggle("open");
  });

  return card;
}

// ==========================================
// 9. PUBLIC LETTERS
// ==========================================

async function loadPublicLetters() {
  if (!firebaseInitialized || !db) return;

  const host = $("#publicLetters");
  const status = $("#publicStatus");

  try {
    const q = query(
      collection(db, "letters"),
      where("visibility", "==", "public"),
      orderBy("createdAt", "desc"),
      limit(100)
    );

    const snap = await getDocs(q);
    host.replaceChildren();

    if (snap.empty) {
      const empty = document.createElement("p");
      empty.className = "tiny";
      empty.textContent =
        "Chưa có lời chúc công khai nào. Hãy là người đầu tiên gửi thư nèee 💗";
      host.append(empty);
      status.textContent = "";
      return;
    }

    snap.forEach(doc => {
      host.append(makeLetterCard(doc.data()));
    });

    status.textContent =
      `Có ${snap.size} chiếc thư đáng yêu dành cho Nhiii 💗`;
  } catch (error) {
    console.error("Public letters error:", error);
    status.textContent =
      "Chưa tải được lời chúc. Kiểm tra Firestore Rules hoặc chỉ mục Firestore nha.";
  }
}

// ==========================================
// 10. SEND LETTER
// ==========================================

$("#letterForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!firebaseInitialized || !authReady) {
    showToast("Firebase đang khởi tạo. Đợi một chút nha 💗");
    return;
  }

  if (!currentUser) {
    showToast("Bạn cần đăng nhập trước khi gửi thư nha 💌");
    return;
  }

  const nickname = $("#nickname").value.trim();
  const message = $("#message").value.trim();

  if (!nickname || !message) {
    showToast("Điền tên và lời nhắn trước nhaaa 💌");
    return;
  }

  const visibility = document.querySelector(
    'input[name="visibility"]:checked'
  )?.value;

  if (!["public", "private"].includes(visibility)) {
    showToast("Hãy chọn chế độ hiển thị nha.");
    return;
  }

  const submitButton = $("#sendLetter");
  submitButton.disabled = true;

  try {
    await addDoc(collection(db, "letters"), {
      nickname,
      message,
      sticker: $("#sticker").value,
      visibility,
      senderUid: currentUser.uid,
      createdAt: serverTimestamp()
    });

    $("#letterForm").reset();
    $("#sentMessage").hidden = false;

    showToast("YAYYY!! Chiếc thư đã được gửi đến Nhiii 💌");

    await loadPublicLetters();

    if (isAdmin()) {
      await loadPrivateLetters();
    }
  } catch (error) {
    console.error("Send letter error:", error);
    showToast("Chưa gửi được thư. Kiểm tra Firebase Rules nha 💗");
  } finally {
    submitButton.disabled = !currentUser;
  }
});

// ==========================================
// 11. ADMIN
// ==========================================

function updateAdminUI() {
  if (!authReady) return;

  $("#adminLogout").hidden = !isAdmin();

  if (!isAdmin()) {
    $("#privateLetters").replaceChildren();
  }
}

$("#adminOpen").addEventListener("click", () => {
  goTo("admin");
  $("#adminStatus").textContent = isAdmin()
    ? "Đã đăng nhập bằng tài khoản admin."
    : "Vui lòng đăng nhập bằng tài khoản quản trị.";
});

$("#adminBack").addEventListener("click", () => {
  goTo("end");
});

$("#adminLogin").addEventListener("submit", async event => {
  event.preventDefault();

  if (!initFirebase()) {
    $("#adminStatus").textContent =
      "Firebase chưa được cấu hình nha 💗";
    return;
  }

  const email = $("#adminEmail").value.trim();
  const password = $("#adminPassword").value;
  const button = $("#adminSignIn");

  button.disabled = true;

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    if (credential.user.uid !== ADMIN_UID) {
      await signOut(auth);
      $("#adminStatus").textContent =
        "Tài khoản này chưa được cấp quyền quản trị.";
      return;
    }

    $("#adminStatus").textContent =
      "Đăng nhập thành công! Đang tải thư riêng tư...";

    await loadPrivateLetters();
  } catch (error) {
    console.error("Admin login error:", error);
    $("#adminStatus").textContent =
      "Đăng nhập chưa thành công. Kiểm tra email và mật khẩu nha.";
  } finally {
    button.disabled = false;
  }
});

async function loadPrivateLetters() {
  if (!isAdmin() || !db) return;

  try {
    const q = query(
      collection(db, "letters"),
      where("visibility", "==", "private"),
      orderBy("createdAt", "desc"),
      limit(200)
    );

    const snap = await getDocs(q);
    const host = $("#privateLetters");
    host.replaceChildren();

    if (snap.empty) {
      const empty = document.createElement("p");
      empty.className = "tiny";
      empty.textContent = "Chưa có thư riêng tư nào nè.";
      host.append(empty);
    }

    snap.forEach(doc => {
      host.append(makeLetterCard(doc.data(), true));
    });

    $("#adminStatus").textContent =
      `Đã tải ${snap.size} thư riêng tư.`;
    $("#adminLogout").hidden = false;
  } catch (error) {
    console.error("Private letters error:", error);
    $("#adminStatus").textContent =
      "Không thể đọc thư riêng tư. Kiểm tra UID, Rules hoặc chỉ mục Firestore nha.";
  }
}

$("#adminLogout").addEventListener("click", async () => {
  if (!auth) return;

  try {
    await signOut(auth);
    $("#privateLetters").replaceChildren();
    $("#adminStatus").textContent = "Đã đăng xuất.";
    showToast("Đã đăng xuất admin 💗");
  } catch (error) {
    console.error(error);
    showToast("Chưa thể đăng xuất.");
  }
});

// ==========================================
// 12. MUSIC
// ==========================================

let audioCtx = null;
let musicTimer = null;
let musicOn = false;
let noteIndex = 0;

const notes = [
  261.63, 329.63, 392, 523.25,
  392, 329.63, 293.66, 349.23,
  440, 587.33, 440, 349.23
];

function playNote(freq) {
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "sine";
  osc.frequency.value = freq;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.95);
}

$("#musicToggle").addEventListener("click", async () => {
  if (!musicOn) {
    audioCtx = audioCtx ||
      new (window.AudioContext || window.webkitAudioContext)();

    await audioCtx.resume();
    musicOn = true;

    $("#musicToggle").textContent = "♫ PAUSE MUSIC";
    $("#musicToggle").setAttribute("aria-pressed", "true");

    playNote(notes[noteIndex++ % notes.length]);

    musicTimer = setInterval(() => {
      playNote(notes[noteIndex++ % notes.length]);
    }, 480);
  } else {
    musicOn = false;
    clearInterval(musicTimer);

    $("#musicToggle").textContent = "♫ PLAY MUSIC";
    $("#musicToggle").setAttribute("aria-pressed", "false");
  }
});

// ==========================================
// 13. START
// ==========================================

createVisitorAuthUI();
initFirebase();
