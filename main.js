// Chaves usadas para guardar e recuperar os dados deste app neste navegador.
const STORAGE_KEYS = {
    profile: "christmas4u-profile",
    posts: "christmas4u-posts",
    likes: "christmas4u-likes"
};
const OWNER_EMAIL = "etecti951@gmail.com";

// Textos dos documentos exibidos dentro do modal.
const documents = {
    privacy: {
        title: "Política de Privacidade",
        body: `
            <p><strong>Esta versão é uma demonstração educativa.</strong> Não existe servidor nem serviço de autenticação ligado a este site.</p>
            <h3>O que fica armazenado</h3>
            <p>Nome, e-mail informado, biografia, foto escolhida, publicações e curtidas são guardados no armazenamento local deste navegador (localStorage). Esses dados não são enviados a terceiros pelo aplicativo. O modo leitor anônimo não grava um perfil.</p>
            <h3>Como controlar seus dados</h3>
            <p>Você pode alterar ou remover informações no perfil. Ao sair, seu perfil local é removido; publicações já feitas permanecem neste navegador. Limpar os dados do site no navegador também apaga o conteúdo local.</p>
            <h3>Imagens</h3>
            <p>Imagens escolhidas são convertidas para dados locais do navegador. Use arquivos pequenos e evite incluir informações pessoais sensíveis.</p>
            <p>Este texto descreve o protótipo e não substitui uma política jurídica de um serviço real.</p>`
    },
    terms: {
        title: "Termos de Uso",
        body: `
            <p>Ao usar o Christmas4U, você concorda com estas regras para esta demonstração local.</p>
            <h3>Convivência</h3>
            <ul><li>Compartilhe conteúdo respeitoso e relacionado à comunidade.</li><li>Não publique dados pessoais seus ou de outras pessoas sem autorização.</li><li>Você é responsável pelo conteúdo que escreve e pelas imagens que escolhe.</li></ul>
            <h3>Limites da demonstração</h3>
            <p>O aplicativo não oferece autenticação real, sincronização entre dispositivos, moderação, recuperação de conta ou armazenamento em nuvem. O perfil é apenas local e pode ser apagado pelo navegador. O modo leitor anônimo permite apenas visualizar publicações e perfis.</p>
            <p>Ao continuar, você confirma que compreendeu que este projeto é demonstrativo e não deve ser usado para guardar informações sensíveis.</p>`
    }
};

// Liga o JavaScript aos elementos principais definidos no HTML.
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const feedList = document.getElementById("feed-list");
const modalOverlay = document.getElementById("modal-overlay");
const modalContent = document.getElementById("modal-content");
const toast = document.getElementById("toast");
// A sessão anônima existe só enquanto a página está aberta; não é salva como perfil.
let profile = loadJson(STORAGE_KEYS.profile, null);
let isAnonymousReader = false;
const savedPosts = loadJson(STORAGE_KEYS.posts, null);
// Remove posts e curtidas deixados por perfis de demonstração de versões anteriores.
const previousDemoProfiles = new Set(["lia martins", "rafa costa"]);
const storedPosts = Array.isArray(savedPosts) ? savedPosts : [];
let posts = storedPosts.filter(post => !previousDemoProfiles.has(String(post.author || "").trim().toLowerCase()));
const removedPostIds = new Set(storedPosts.filter(post => previousDemoProfiles.has(String(post.author || "").trim().toLowerCase())).map(post => post.id));
const savedLikes = loadJson(STORAGE_KEYS.likes, []);
let likes = Array.isArray(savedLikes) ? savedLikes.filter(id => !removedPostIds.has(id)) : [];
let selectedPostImage = "";
let toastTimer;

if (posts.length !== storedPosts.length) {
    saveJson(STORAGE_KEYS.posts, posts);
    if (likes.length !== (Array.isArray(savedLikes) ? savedLikes.length : 0)) {
        saveJson(STORAGE_KEYS.likes, likes);
    }
}

// Converte o texto do localStorage de volta para dados JavaScript.
function loadJson(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        console.error(`Não foi possível ler ${key} do armazenamento local.`, error);
        return fallback;
    }
}

// Converte os dados para texto e salva no localStorage; não envia nada a um servidor.
function saveJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error(`Não foi possível salvar ${key} no armazenamento local.`, error);
        showToast("Não foi possível salvar. Verifique o espaço disponível no navegador.");
        return false;
    }
}

// Evita que texto de usuários seja interpretado como marcação HTML.
function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function initials(name) {
    return (name || "?").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
}

// O selo DEV depende apenas do e-mail digitado: é visual, não uma verificação de identidade.
function isOwner(email) {
    return String(email || "").trim().toLowerCase() === OWNER_EMAIL;
}

function avatarMarkup(name, image, className = "avatar") {
    const safeName = escapeHtml(name);
    return `<span class="${className}" aria-label="Foto de ${safeName}">${image ? `<img src="${escapeHtml(image)}" alt="">` : escapeHtml(initials(name))}</span>`;
}

function avatarContent(name, image) {
    return image ? `<img src="${escapeHtml(image)}" alt="">` : escapeHtml(initials(name));
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

// Alterna entre a tela de entrada e o app, ajustando os limites do modo leitor.
function setAuthenticated(isAuthenticated) {
    loginView.classList.toggle("hidden", isAuthenticated);
    appView.classList.toggle("hidden", !isAuthenticated);
    appView.classList.toggle("read-only", isAuthenticated && isAnonymousReader);
    document.getElementById("open-settings").classList.toggle("hidden", isAnonymousReader);
    document.getElementById("exit-reader").classList.toggle("hidden", !isAnonymousReader);
    if (isAuthenticated) {
        updateProfileUI();
        renderFeed();
        showView("feed");
    }
}

// Atualiza avatar, nome, preferências e textos conforme o perfil ativo.
function updateProfileUI() {
    document.getElementById("top-avatar").innerHTML = avatarContent(profile.name, profile.avatar);
    document.getElementById("top-name").textContent = profile.name;
    document.getElementById("top-role").classList.toggle("hidden", !isOwner(profile.email));
    document.getElementById("settings-avatar").innerHTML = avatarContent(profile.name, profile.avatar);
    document.getElementById("profile-name").value = profile.name;
    document.getElementById("profile-bio").value = profile.bio || "";
    document.getElementById("brightness").value = profile.brightness || 100;
    updateBrightness(profile.brightness || 100);
    document.getElementById("side-description").textContent = isAnonymousReader
        ? "Modo somente leitura: você pode ver publicações e perfis, sem criar conteúdo."
        : "Crie posts com texto e foto, curta publicações e encontre perfis.";
}

// Desenha os posts salvos; o mesmo processo serve ao feed e aos resultados da busca.
function renderFeed(target = feedList, filter = "") {
    const normalizedFilter = filter.trim().toLocaleLowerCase("pt-BR");
    const visiblePosts = posts.filter(post => `${post.author} ${post.text}`.toLocaleLowerCase("pt-BR").includes(normalizedFilter));
    if (!visiblePosts.length) {
        target.innerHTML = `<div class="empty-state">Ainda não há publicações para mostrar. Volte mais tarde. 🎄</div>`;
        return;
    }

    target.innerHTML = visiblePosts.map(post => {
        const liked = likes.includes(post.id);
        const authorImage = post.author === profile.name ? profile.avatar : post.avatar;
        const formattedTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(post.createdAt));
        return `
            <article class="post-card">
                <div class="post-head">
                    ${avatarMarkup(post.author, authorImage, "avatar avatar-small")}
                    <div><div class="post-author">${escapeHtml(post.author)}${isOwner(post.email) || (!post.email && post.author === profile.name && isOwner(profile.email)) ? ' <span class="role-badge">DEV</span>' : ""}</div><div class="post-time">${formattedTime}</div></div>
                </div>
                <p class="post-text">${escapeHtml(post.text).replace(/\n/g, "<br>")}</p>
                ${post.image ? `<img class="post-image" src="${escapeHtml(post.image)}" alt="Imagem compartilhada por ${escapeHtml(post.author)}">` : ""}
                <div class="post-actions">
                    ${isAnonymousReader
                        ? `<span class="action-button"><span aria-hidden="true">♡</span> ${post.likes} curtidas</span>`
                        : `<button class="action-button ${liked ? "liked" : ""}" type="button" data-like="${escapeHtml(post.id)}" aria-pressed="${liked}"><span aria-hidden="true">${liked ? "♥" : "♡"}</span> ${post.likes + (liked ? 1 : 0)} curtidas</button>`}
                    <span class="action-button" aria-label="Publicação de Natal">✦ Natal</span>
                </div>
            </article>`;
    }).join("");
}

// Esconde as telas e revela a escolhida na barra de navegação.
function showView(viewName) {
    if (isAnonymousReader && viewName === "settings") {
        showToast("As configurações não estão disponíveis no modo leitor.");
        return;
    }
    document.querySelectorAll(".page-view").forEach(view => view.classList.add("hidden"));
    const view = document.getElementById(`${viewName}-view`);
    if (view) view.classList.remove("hidden");
    document.querySelectorAll(".nav-button").forEach(button => button.classList.toggle("active", button.dataset.view === viewName));
    if (viewName === "people") renderPeople();
    if (viewName === "search") {
        document.getElementById("search-input").value = "";
        renderFeed(document.getElementById("search-results"));
    }
    if (viewName === "settings") updateProfileUI();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// Monta a lista de perfis a partir dos autores dos posts existentes.
function renderPeople() {
    const people = new Map();
    posts.forEach(post => {
        const existing = people.get(post.author);
        if (!existing || (post.author === profile.name && profile.avatar)) {
            people.set(post.author, { name: post.author, email: post.email || (post.author === profile.name ? profile.email : ""), avatar: post.author === profile.name ? profile.avatar : post.avatar, bio: post.author === profile.name ? profile.bio : "" });
        }
    });
    if (!isAnonymousReader && !people.has(profile.name)) people.set(profile.name, { name: profile.name, email: profile.email, avatar: profile.avatar, bio: profile.bio });
    const target = document.getElementById("people-list");
    target.innerHTML = [...people.values()].map(person => `
        <article class="person-card">
            ${avatarMarkup(person.name, person.avatar)}
            <div><div class="person-name">${escapeHtml(person.name)}${isOwner(person.email) ? ' <span class="role-badge">DEV</span>' : ""}${person.name === profile.name ? " <span>(você)</span>" : ""}</div>
            <div class="person-bio">${escapeHtml(person.bio || "Celebrando momentos especiais.")}</div></div>
        </article>`).join("");
}

// Abre o modal compartilhado por posts, termos e política de privacidade.
function openModal(title, body) {
    modalContent.innerHTML = `<h2 id="modal-title">${escapeHtml(title)}</h2>${body}`;
    modalOverlay.classList.remove("hidden");
    document.getElementById("close-modal").focus();
}

function openDocument(key) {
    openModal(documents[key].title, documents[key].body);
}

// Cria o formulário de publicação; a checagem impede escrita como leitor anônimo.
function openPostComposer() {
    if (isAnonymousReader) {
        showToast("O modo leitor não permite criar publicações.");
        return;
    }
    selectedPostImage = "";
    openModal("Compartilhe um momento", `
        <form id="post-form" class="post-form">
            <label for="post-text">Sua publicação</label>
            <textarea id="post-text" maxlength="600" placeholder="Uma receita, uma lembrança, uma decoração..." required></textarea>
            <label for="post-image-file" class="button button-secondary">＋ Adicionar uma foto (opcional)</label>
            <input id="post-image-file" type="file" accept="image/*" hidden>
            <div id="post-image-preview"></div>
            <button class="button button-primary" type="submit">Publicar <span aria-hidden="true">✦</span></button>
        </form>`);

    document.getElementById("post-image-file").addEventListener("change", event => {
        readImage(event.target.files[0], image => {
            selectedPostImage = image;
            document.getElementById("post-image-preview").innerHTML = `<img class="image-preview" src="${escapeHtml(image)}" alt="Prévia da imagem da publicação">`;
        });
    });
    document.getElementById("post-form").addEventListener("submit", event => {
        event.preventDefault();
        const text = document.getElementById("post-text").value.trim();
        if (!text) return;
        const nextPosts = [{ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, author: profile.name, email: profile.email, avatar: profile.avatar, createdAt: Date.now(), text, image: selectedPostImage, likes: 0 }, ...posts];
        if (!saveJson(STORAGE_KEYS.posts, nextPosts)) return;
        posts = nextPosts;
        closeModal();
        showView("feed");
        renderFeed();
        showToast("Sua publicação foi compartilhada! 🎄");
    });
}

// Lê imagens locais pequenas como texto para poder guardá-las no navegador.
function readImage(file, onLoad) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
        showToast("Escolha um arquivo de imagem.");
        return;
    }
    if (file.size > 1024 * 1024) {
        showToast("A imagem deve ter até 1 MB para caber no armazenamento local.");
        return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => onLoad(reader.result));
    reader.addEventListener("error", () => showToast("Não foi possível abrir essa imagem."));
    reader.readAsDataURL(file);
}

function closeModal() {
    modalOverlay.classList.add("hidden");
    modalContent.innerHTML = "";
}

// Simula o brilho com uma camada clara ou escura sobre toda a página.
function updateBrightness(value) {
    document.getElementById("brightness-value").textContent = `${value}%`;
    const overlay = document.getElementById("brightness-overlay");
    overlay.style.background = value > 100 ? "#fff" : "#000";
    overlay.style.opacity = String(Math.abs(100 - value) / 100);
}

// Entrada comum: guarda o perfil local; o e-mail do proprietário recebe o nome definido no app.
document.getElementById("login-form").addEventListener("submit", event => {
    event.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const name = isOwner(email) ? "Pigeon_master" : document.getElementById("login-name").value.trim();
    if (!name || !email || !document.getElementById("accept-terms").checked) return;
    const previous = loadJson(STORAGE_KEYS.profile, {});
    const nextProfile = { name, email, bio: previous?.email === email ? previous.bio || "" : "", avatar: previous?.email === email ? previous.avatar || "" : "", brightness: previous?.email === email ? previous.brightness || 100 : 100 };
    if (!saveJson(STORAGE_KEYS.profile, nextProfile)) {
        document.getElementById("login-error").textContent = "Não foi possível salvar o perfil neste navegador.";
        return;
    }
    profile = nextProfile;
    isAnonymousReader = false;
    setAuthenticated(true);
});

// Leitor anônimo só visualiza conteúdo e não altera nem salva um perfil.
document.getElementById("anonymous-login").addEventListener("click", () => {
    if (!document.getElementById("accept-terms").checked) {
        document.getElementById("login-error").textContent = "Aceite os Termos de Uso e a Política de Privacidade para continuar.";
        return;
    }
    profile = { name: "Leitor anônimo", email: "", bio: "", avatar: "", brightness: 100 };
    isAnonymousReader = true;
    document.getElementById("login-error").textContent = "";
    setAuthenticated(true);
});

// Eventos de navegação, modais e botões que aparecem dentro de conteúdo dinâmico.
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", event => {
    event.preventDefault();
    if (profile) showView(button.dataset.view);
}));

document.querySelectorAll('[data-action="new-post"]').forEach(button => button.addEventListener("click", openPostComposer));
document.getElementById("open-settings").addEventListener("click", () => showView("settings"));
document.getElementById("exit-reader").addEventListener("click", () => {
    profile = null;
    isAnonymousReader = false;
    document.getElementById("login-form").reset();
    setAuthenticated(false);
});
document.getElementById("close-modal").addEventListener("click", closeModal);
modalOverlay.addEventListener("click", event => {
    if (event.target === modalOverlay) closeModal();
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modalOverlay.classList.contains("hidden")) closeModal();
});

document.addEventListener("click", event => {
    const documentButton = event.target.closest("[data-document]");
    if (documentButton) openDocument(documentButton.dataset.document);
    const likeButton = event.target.closest("[data-like]");
    if (likeButton) {
        if (isAnonymousReader) return;
        const postId = likeButton.dataset.like;
        const nextLikes = likes.includes(postId) ? likes.filter(id => id !== postId) : [...likes, postId];
        if (saveJson(STORAGE_KEYS.likes, nextLikes)) {
            likes = nextLikes;
            renderFeed();
            if (!document.getElementById("search-view").classList.contains("hidden")) {
                renderFeed(document.getElementById("search-results"), document.getElementById("search-input").value);
            }
        }
    }
});

document.getElementById("search-input").addEventListener("input", event => renderFeed(document.getElementById("search-results"), event.target.value));

// Salva mudanças no perfil e atualiza o nome/foto nos posts do mesmo e-mail.
document.getElementById("profile-form").addEventListener("submit", event => {
    event.preventDefault();
    if (isAnonymousReader) return;
    const nextProfile = { ...profile, name: document.getElementById("profile-name").value.trim(), bio: document.getElementById("profile-bio").value.trim() };
    if (!nextProfile.name) return;
    const updatedPosts = posts.map(post => post.email === profile.email || (!post.email && post.author === profile.name)
        ? { ...post, author: nextProfile.name, email: profile.email, avatar: nextProfile.avatar }
        : post);
    if (!saveJson(STORAGE_KEYS.profile, nextProfile) || !saveJson(STORAGE_KEYS.posts, updatedPosts)) return;
    profile = nextProfile;
    posts = updatedPosts;
    updateProfileUI();
    renderFeed();
    document.getElementById("settings-message").textContent = "Perfil atualizado com sucesso.";
    showToast("Perfil atualizado.");
});

document.getElementById("avatar-file").addEventListener("change", event => readImage(event.target.files[0], image => {
    const nextProfile = { ...profile, avatar: image };
    if (saveJson(STORAGE_KEYS.profile, nextProfile)) {
        profile = nextProfile;
        updateProfileUI();
        showToast("Foto de perfil atualizada.");
    }
}));

document.getElementById("brightness").addEventListener("input", event => updateBrightness(event.target.value));
document.getElementById("brightness").addEventListener("change", event => {
    const nextProfile = { ...profile, brightness: Number(event.target.value) };
    if (saveJson(STORAGE_KEYS.profile, nextProfile)) profile = nextProfile;
});

// A saída remove apenas o perfil salvo; posts e curtidas continuam neste navegador.
document.getElementById("logout-button").addEventListener("click", () => {
    if (!confirm("Deseja sair? O perfil será removido deste navegador, mas as publicações locais continuarão visíveis.")) return;
    try {
        localStorage.removeItem(STORAGE_KEYS.profile);
    } catch (error) {
        console.error("Não foi possível remover o perfil local.", error);
        showToast("Não foi possível sair. Verifique as permissões do navegador.");
        return;
    }
    profile = null;
    document.getElementById("login-form").reset();
    document.getElementById("brightness-overlay").style.opacity = "0";
    setAuthenticated(false);
});

// Ao abrir ou atualizar a página, restaura um perfil válido ou mostra o login.
if (profile && typeof profile.name === "string" && typeof profile.email === "string") {
    setAuthenticated(true);
} else {
    profile = null;
    setAuthenticated(false);
}
