const GROQ_API = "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";
const TAVILY_API = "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"; // Siz bergan kalit
const MODEL = "llama-3.3-70b-versatile";

let appData = JSON.parse(localStorage.getItem('uz_ai_pro_data')) || {
    user: null, chats: [], currentChatId: null
};

document.addEventListener("DOMContentLoaded", () => {
    if (!appData.user) document.getElementById('auth-modal').classList.remove('hidden');
    else initApp();

    document.getElementById('reg-btn').onclick = registerUser;
    document.getElementById('new-chat-btn').onclick = createNewChat;
    document.getElementById('send-btn').onclick = onSend;
    document.getElementById('logout-btn').onclick = logout;
    document.getElementById('user-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); }
    });
});

function initApp() {
    document.getElementById('profile-name').innerText = appData.user.name;
    document.getElementById('user-avatar').innerText = appData.user.name[0].toUpperCase();
    renderHistory();
    if (appData.currentChatId) loadChat(appData.currentChatId);
    else createNewChat();
}

function registerUser() {
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    if (name && email.includes('@')) {
        appData.user = { name, email };
        saveData();
        location.reload();
    }
}

// 1. INTERNET QIDIRUV (Tavily API)
async function searchWeb(query) {
    try {
        const res = await fetch("https://api.tavily.com/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ api_key: TAVILY_API, query: query, search_depth: "basic", max_results: 3 })
        });
        const data = await res.json();
        return data.results.map(r => `Manba: ${r.title}\nMa'lumot: ${r.content}\nLink: ${r.url}`).join("\n\n");
    } catch (e) { return "Internetdan ma'lumot olishda xato yuz berdi."; }
}

// 2. ASOSIY AI MANTIQI
async function fetchAI(prompt, history) {
    const keywords = ["kim", "nima", "qachon", "hozir", "yangilik", "kurs", "ob-havo", "haqida", "malumot", "prezident", "narx"];
    let isSearchNeeded = keywords.some(k => prompt.toLowerCase().includes(k));
    
    let webContext = "";
    if (isSearchNeeded) {
        const loader = showStatus("Internetdan dolzarb ma'lumotlar qidirilmoqda...");
        webContext = await searchWeb(prompt);
        loader.remove();
    }

    const systemPrompt = `Isming Uzbek AI Pro. Yaratuvchi: Asadbek. 
    Foydalanuvchi: ${appData.user.name}.
    ${isSearchNeeded ? `INTERNET MA'LUMOTLARI: ${webContext}\n\nUshbu ma'lumotlar asosida eng so'nggi va aniq javobni o'zbek tilida ber. Manbalarni ko'rsatishing mumkin.` : "O'z bilimlaring asosida o'zbekcha javob ber."}
    Muloqot tabiiy bo'lsin. Har bir gapda foydalanuvchi ismini ishlatma.`;

    try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_API}` },
            body: JSON.stringify({
                model: MODEL,
                messages: [{ role: "system", content: systemPrompt }, ...history.slice(-8)],
                temperature: 0.5
            })
        });
        const data = await res.json();
        return data.choices[0].message.content;
    } catch (e) { return "Tizim ulanishida xatolik yuz berdi."; }
}

// 3. UI VA CHATLAR BOSHQARUVI
function renderHistory() {
    const list = document.getElementById('history-list');
    list.innerHTML = '';
    appData.chats.forEach(chat => {
        const div = document.createElement('div');
        div.className = `history-item group flex items-center justify-between p-3 rounded-xl cursor-pointer mb-1 ${chat.id === appData.currentChatId ? 'active' : 'hover:bg-white/5 text-gray-400'}`;
        div.innerHTML = `
            <div class="flex items-center gap-3 truncate flex-1" onclick="loadChat(${chat.id})">
                <i class="far fa-comment-dots text-xs"></i>
                <span class="text-sm truncate font-medium">${chat.title}</span>
            </div>
            <div class="relative">
                <button class="opacity-0 group-hover:opacity-100 p-1 hover:text-white" onclick="toggleMenu(event, ${chat.id})">
                    <i class="fas fa-ellipsis-v text-[10px]"></i>
                </button>
                <div id="dropdown-${chat.id}" class="dropdown-menu hidden">
                    <button onclick="deleteChat(event, ${chat.id})" class="w-full text-left p-3 text-red-400 text-xs hover:bg-red-500/10 rounded-xl">
                        <i class="fas fa-trash-alt mr-2"></i> O'chirish
                    </button>
                </div>
            </div>
        `;
        list.appendChild(div);
    });
}

function showStatus(text) {
    const loader = document.createElement('div');
    loader.className = "flex items-center gap-2 text-blue-400 text-[10px] ml-6 mb-4 animate-pulse font-bold uppercase tracking-wider";
    loader.innerHTML = `<i class="fas fa-circle-notch fa-spin"></i> ${text}`;
    document.getElementById('chat-content').appendChild(loader);
    return loader;
}

async function onSend() {
    const input = document.getElementById('user-input');
    const val = input.value.trim();
    if (!val) return;
    addMessage(val, true);
    input.value = '';
    
    const chat = appData.chats.find(c => c.id === appData.currentChatId);
    if (chat.messages.length === 0) chat.title = val.substring(0, 25);
    chat.messages.push({ role: "user", content: val });
    
    const aiResponse = await fetchAI(val, chat.messages);
    addMessage(aiResponse, false);
    chat.messages.push({ role: "assistant", content: aiResponse });
    saveData();
    renderHistory();
}

function addMessage(text, isUser = false) {
    const content = document.getElementById('chat-content');
    const div = document.createElement('div');
    div.className = `flex w-full ${isUser ? 'justify-end' : 'justify-start'} animate-msg`;
    let html = text.replace(/```([\s\S]*?)```/g, '<pre class="bg-black/40 p-4 rounded-xl my-2 text-xs text-blue-300 overflow-x-auto border border-white/5"><code>$1</code></pre>')
                   .replace(/\*\*(.*?)\*\*/g, '<b class="text-blue-400">$1</b>')
                   .replace(/\n/g, '<br>');
    div.innerHTML = `<div class="max-w-[85%] ${isUser ? 'user-bubble shadow-lg' : 'ai-bubble shadow-xl'}"><p class="text-[14px] leading-relaxed">${html}</p></div>`;
    content.appendChild(div);
    content.scrollTo({ top: content.scrollHeight, behavior: 'smooth' });
}

function createNewChat() {
    const id = Date.now();
    appData.chats.unshift({ id, title: "Yangi suhbat", messages: [] });
    appData.currentChatId = id;
    saveData();
    renderHistory();
    loadChat(id);
}

function loadChat(id) {
    appData.currentChatId = id;
    const chat = appData.chats.find(c => c.id === id);
    const content = document.getElementById('chat-content');
    content.innerHTML = '';
    chat.messages.forEach(msg => addMessage(msg.content, msg.role === 'user'));
    renderHistory();
    saveData();
}

function deleteChat(e, id) {
    e.stopPropagation();
    appData.chats = appData.chats.filter(c => c.id !== id);
    if (appData.currentChatId === id) appData.currentChatId = appData.chats.length > 0 ? appData.chats[0].id : null;
    saveData();
    if (!appData.currentChatId) createNewChat();
    else { renderHistory(); loadChat(appData.currentChatId); }
}

function toggleMenu(e, id) {
    e.stopPropagation();
    const d = document.getElementById(`dropdown-${id}`);
    document.querySelectorAll('.dropdown-menu').forEach(menu => menu !== d && menu.classList.add('hidden'));
    d.classList.toggle('hidden');
}

function saveData() { localStorage.setItem('uz_ai_pro_data', JSON.stringify(appData)); }
function logout() { localStorage.removeItem('uz_ai_pro_data'); location.reload(); }
window.onclick = () => document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
