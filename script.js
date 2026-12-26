
/* RANDOMLY - MAIN JAVASCRIPT */

const SUPABASE_URL = "https://qbugwuohckeugwavytuk.supabase.co";
const SUPABASE_KEY = "sb_publishable_Fg0mTNo-6q04ORmthbtoVA_1C0AaUFn";

// Connect to Supabase
const db = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

// Get website elements
const authSection = document.getElementById("auth-section");
const chatSection = document.getElementById("chat-section");

const usernameInput = document.getElementById("username");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const authStatus = document.getElementById("auth-status");
const chatStatus = document.getElementById("chat-status");

const messagesBox = document.getElementById("messages");
const messageInput = document.getElementById("message-input");

let currentUser = null;
let realtimeChannel = null;

// Show login and signup
function showLogin() {
  authSection.classList.remove("hidden");
  chatSection.classList.add("hidden");
}

// Show approved community chat
function showChat() {
  authSection.classList.add("hidden");
  chatSection.classList.remove("hidden");
}

// SIGN UP
document.getElementById("signup-btn").onclick = async () => {
  const username = usernameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!username || !email || !password) {
    authStatus.textContent = "Please fill in every field.";
    return;
  }

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    authStatus.textContent =
      "Username must be 3-20 letters, numbers or underscores.";
    return;
  }

  if (password.length < 8) {
    authStatus.textContent =
      "Password must contain at least 8 characters.";
    return;
  }

  authStatus.textContent = "Creating account...";

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
  data: { username },
  emailRedirectTo: "https://stoicishu-ui.github.io/randomly-chitainge/"
    }

  if (error) {
    authStatus.textContent = error.message;
    return;
  }

  if (data.session) {
    await loadAccount(data.user);
  } else {
    authStatus.textContent =
      "Account created! Check your email to confirm your account, then log in.";
  }
};

// LOG IN
document.getElementById("login-btn").onclick = async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    authStatus.textContent = "Enter your email and password.";
    return;
  }

  authStatus.textContent = "Logging in...";

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    authStatus.textContent = error.message;
    return;
  }

  await loadAccount(data.user);
};

// LOAD ACCOUNT
async function loadAccount(user) {
  currentUser = user;

  const { data: profile, error } = await db
    .from("profiles")
    .select("username, approved, is_admin")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    showLogin();
    authStatus.textContent =
      "Could not load your profile. Please try again.";
    return;
  }

  if (!profile.approved) {
    showLogin();
    authStatus.textContent =
      "Your account is waiting for administrator approval.";
    return;
  }

  showChat();

  document.getElementById("welcome-user").textContent =
    "Welcome, " + profile.username;

  await loadMessages();
  startRealtime();
}

// LOAD MESSAGES
async function loadMessages() {
  messagesBox.replaceChildren();

  const { data, error } = await db
    .from("messages")
    .select("id, sender_id, content, created_at")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    chatStatus.textContent = "Could not load messages.";
    return;
  }

  if (!data || data.length === 0) {
    messagesBox.textContent = "No messages yet. Say hello!";
    return;
  }

  const ids = [...new Set(data.map(m => m.sender_id))];

  const { data: profiles } = await db
    .from("profiles")
    .select("id, username")
    .in("id", ids);

  const names = {};

  (profiles || []).forEach(profile => {
    names[profile.id] = profile.username;
  });

  messagesBox.replaceChildren();

  data.forEach(message => {
    addMessage(message, names[message.sender_id] || "Member");
  });

  messagesBox.scrollTop = messagesBox.scrollHeight;
}

// DISPLAY MESSAGE SAFELY
function addMessage(message, username) {
  const item = document.createElement("p");

  const name = document.createElement("strong");
  name.textContent = username + ": ";

  const content = document.createElement("span");
  content.textContent = message.content;

  item.append(name, content);
  messagesBox.appendChild(item);

  messagesBox.scrollTop = messagesBox.scrollHeight;
}

// SEND MESSAGE
document.getElementById("message-form").onsubmit = async (event) => {
  event.preventDefault();

  if (!currentUser) return;

  const content = messageInput.value.trim();

  if (!content) return;

  if (content.length > 1000) {
    chatStatus.textContent = "Message is too long.";
    return;
  }

  chatStatus.textContent = "Sending...";

  const { error } = await db
    .from("messages")
    .insert({
      sender_id: currentUser.id,
      content
    });

  if (error) {
    chatStatus.textContent = error.message;
    return;
  }

  messageInput.value = "";
  chatStatus.textContent = "";
};

// LIVE MESSAGE UPDATES
function startRealtime() {
  if (realtimeChannel) {
    db.removeChannel(realtimeChannel);
  }

  realtimeChannel = db
    .channel("randomly-community-messages")
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages"
      },
      () => loadMessages()
    )
    .subscribe();
}

// LOG OUT
document.getElementById("logout-btn").onclick = async () => {
  if (realtimeChannel) {
    await db.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  await db.auth.signOut();

  currentUser = null;
  showLogin();
  authStatus.textContent = "You have logged out.";
};

// CHECK EXISTING LOGIN
async function checkLogin() {
  const { data } = await db.auth.getSession();

  if (data.session) {
    await loadAccount(data.session.user);
  } else {
    showLogin();
  }
}

checkLogin();

// WATCH LOGIN CHANGES
db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    currentUser = null;
    showLogin();
  }
});
