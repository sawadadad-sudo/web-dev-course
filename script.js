// ================= МАССИВ ТОВАРОВ =================
const products = [
    { id: 1, name: "Атаракс", price: 450, category: "pain", img: "atarax.png", prescription: true, description: "Применяется для лечения тревожных расстройств, психосоматических заболеваний, нарушений сна.", contraindications: "Повышенная чувствительность к гидроксизину; тяжёлая почечная или печёночная недостаточность; беременность и период лактации.", sideEffects: "Сонливость, головокружение; сухость во рту; аллергические реакции." },
    { id: 2, name: "Ципрофлоксацин", price: 320, category: "antibiotics", img: "ciprofloxacin.png", prescription: true, description: "Антибактериальный препарат. Применяется при инфекциях мочевыводящих путей, дыхательных путей, кожи и мягких тканей.", contraindications: "Аллергия на фторхинолоны; беременность; детский возраст до 18 лет; эпилепсия.", sideEffects: "Тошнота, диарея; головная боль; фотосенсибилизация; тендинит." },
    { id: 3, name: "Дексонал", price: 280, category: "pain", img: "dexonal.png", prescription: false, description: "Обезболивающий и противовоспалительный препарат. Применяется при болях в суставах и мышцах.", contraindications: "Аллергия на декскетопрофен; язвенная болезнь; тяжёлая почечная недостаточность.", sideEffects: "Диспепсия; головокружение; кожная сыпь." },
    { id: 4, name: "Мексидол", price: 390, category: "vitamins", img: "mexidel.png", prescription: false, description: "Антиоксидант. Применяется при нарушениях мозгового кровообращения, астенических состояниях.", contraindications: "Острая печёночная или почечная недостаточность; аллергия.", sideEffects: "Тошнота; сухость во рту; аллергические реакции." },
    { id: 5, name: "Атаракс (упаковка 50 шт.)", price: 800, category: "pain", img: "atarax_50.png", prescription: true, description: "Увеличенная упаковка Атаракса. Применяется для лечения тревожных расстройств.", contraindications: "Повышенная чувствительность к гидроксизину; тяжёлая почечная или печёночная недостаточность.", sideEffects: "Сонливость; сухость во рту." },
    { id: 6, name: "Ципрофлоксацин (капли)", price: 150, category: "antibiotics", img: "ciprofloxacin_drops.png", prescription: true, description: "Глазные капли с ципрофлоксацином. Применяются при инфекционных заболеваниях глаз.", contraindications: "Аллергия на фторхинолоны; беременность; период лактации.", sideEffects: "Жжение в глазах; зуд; аллергические реакции." }
];

// ================= УВЕДОМЛЕНИЯ =================
function showNotification(text) {
    const msg = document.createElement("div");
    msg.textContent = text;
    msg.style.cssText = "position:fixed;top:20px;right:20px;background:#27AE60;color:#fff;padding:15px 25px;border-radius:8px;font-size:16px;box-shadow:0 4px 12px rgba(0,0,0,.2);z-index:9999;transition:opacity .3s;";
    document.body.appendChild(msg);
    setTimeout(() => { msg.style.opacity = "0"; setTimeout(() => msg.remove(), 300); }, 3000);
}

// ================= ПРОВЕРКА ТЕЛЕФОНА =================
function isValidPhone(phone) {
    const digits = phone.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
}

// ================= КОРЗИНА =================
function addToCart(name, price) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    const existing = cart.find(item => item.name === name);
    if (existing) { existing.quantity += 1; } else { cart.push({ name: name, price: price, quantity: 1 }); }
    localStorage.setItem("cart", JSON.stringify(cart));
    showNotification(name + " добавлен в корзину!");
}

// ================= КАТАЛОГ =================
function renderProducts(list) {
    const container = document.getElementById("product-grid");
    if (!container) return;
    if (list.length === 0) {
        container.innerHTML = "<p style='grid-column: 1 / -1; text-align: center; font-size: 18px; color: #7F8C8D; padding: 40px;'>Ничего не найдено. Попробуйте изменить фильтры.</p>";
        return;
    }
    container.innerHTML = list.map(product => `
        <article>
            <img src="img/${product.img}" alt="${product.name}">
            <h3>${product.name}</h3>
            <p>${product.price} ₽</p>
            <a href="product.html?id=${product.id}">Подробнее</a>
            <button type="button" onclick="addToCart('${product.name}', ${product.price})">В корзину</button>
        </article>
    `).join("");
}

function filterAndRender() {
    if (!document.getElementById("product-grid")) return;
    const searchQuery = (document.getElementById("search-input")?.value || "").toLowerCase();
    const minPrice = Number(document.getElementById("price-min")?.value) || 0;
    const maxPrice = Number(document.getElementById("price-max")?.value) || Infinity;
    const selectedCategories = Array.from(document.querySelectorAll(".filter-cat:checked")).map(cb => cb.value);
    const sortValue = document.getElementById("sort-select")?.value || "default";

    let filtered = products.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchQuery);
        const matchesPrice = product.price >= minPrice && product.price <= maxPrice;
        const matchesCategory = selectedCategories.length === 0 || selectedCategories.includes(product.category);
        return matchesSearch && matchesPrice && matchesCategory;
    });

    if (sortValue === "cheap") filtered.sort((a, b) => a.price - b.price);
    else if (sortValue === "expensive") filtered.sort((a, b) => b.price - a.price);
    renderProducts(filtered);
}

// ================= СТРАНИЦА ТОВАРА =================
function renderProductPage() {
    const container = document.getElementById("product-page");
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get("id")) || 1;
    const product = products.find(p => p.id === id);

    if (!product) {
        container.innerHTML = "<p style='padding: 40px; text-align: center; font-size: 18px;'>Товар не найден.</p>";
        return;
    }

    container.innerHTML = `
        <div class="two prod">
            <div>
                <div class="pimg"><img src="img/${product.img}" alt="${product.name}"></div>
                <button type="button" class="btn green" onclick="addToCart('${product.name}', ${product.price})">В корзину</button>
            </div>
            <div class="info">
                <div class="pname">${product.name}</div>
                <div class="price">${product.price} ₽</div>
                ${product.prescription ? '<div class="rx">Требуется рецепт</div>' : ''}
                <div class="blk"><h3>Инструкция (краткая)</h3><p>${product.description}</p></div>
                <div class="blk"><h3>Противопоказания</h3><p>${product.contraindications}</p></div>
                <div class="blk"><h3>Побочные эффекты</h3><p>${product.sideEffects}</p></div>
            </div>
        </div>
    `;
}

// ================= ЖИВОЙ ПОИСК НА ГЛАВНОЙ =================
function setupLiveSearch() {
    const input = document.getElementById("search");
    const suggestionsBox = document.getElementById("search-suggestions");
    if (!input || !suggestionsBox) return;

    input.addEventListener("input", function() {
        const query = this.value.trim().toLowerCase();
        
        if (query.length < 2) {
            suggestionsBox.classList.remove("active");
            suggestionsBox.innerHTML = "";
            return;
        }

        // Фильтруем товары по названию
        const matches = products.filter(p => p.name.toLowerCase().includes(query)).slice(0, 5); // максимум 5 подсказок

        if (matches.length === 0) {
            suggestionsBox.classList.remove("active");
            suggestionsBox.innerHTML = "";
            return;
        }

        // Отрисовываем подсказки
        suggestionsBox.innerHTML = matches.map(p => `
            <div class="suggestion-item" onclick="window.location.href='product.html?id=${p.id}'">
                ${p.name} <span class="price">${p.price} ₽</span>
            </div>
        `).join("");

        suggestionsBox.classList.add("active");
    });

    // Скрываем подсказки при клике вне поля
    document.addEventListener("click", function(e) {
        if (!input.contains(e.target) && !suggestionsBox.contains(e.target)) {
            suggestionsBox.classList.remove("active");
        }
    });
}

// ================= РЕГИСТРАЦИЯ =================
function setupRegisterForm() {
    const form = document.getElementById("register-form");
    if (!form) return;
    form.addEventListener("submit", function(e) {
        e.preventDefault();
        const name = document.getElementById("reg-name").value.trim();
        const phone = document.getElementById("reg-phone").value.trim();
        const password = document.getElementById("reg-password").value.trim();
        if (!name) { showNotification("Ошибка: введите имя."); return; }
        if (!isValidPhone(phone)) { showNotification("Ошибка: введите корректный номер телефона."); return; }
        if (password.length < 4) { showNotification("Ошибка: пароль должен содержать минимум 4 символа."); return; }
        localStorage.setItem("registeredUser", JSON.stringify({ name, phone, password }));
        showNotification("Регистрация успешна!");
        setTimeout(() => { window.location.href = "login.html"; }, 1000);
    });
}

// ================= ВХОД =================
function setupLoginForm() {
    const form = document.getElementById("login-form");
    if (!form) return;
    form.addEventListener("submit", function(e) {
        e.preventDefault();
        const phone = document.getElementById("login-phone").value.trim();
        const password = document.getElementById("login-password").value.trim();
        if (phone === "admin" && password === "admin") {
            localStorage.setItem("currentUser", JSON.stringify({ name: "Администратор", phone: "admin", role: "admin" }));
            window.location.href = "admin-products.html";
            return;
        }
        if (!isValidPhone(phone)) { showNotification("Ошибка: введите корректный номер телефона."); return; }
        if (!password) { showNotification("Ошибка: введите пароль."); return; }
        const savedUser = JSON.parse(localStorage.getItem("registeredUser"));
        if (!savedUser) { showNotification("Пользователь не найден. Сначала зарегистрируйтесь."); return; }
        if (phone === savedUser.phone && password === savedUser.password) {
            localStorage.setItem("currentUser", JSON.stringify(savedUser));
            window.location.href = "profile.html";
        } else {
            showNotification("Неверный номер телефона или пароль.");
        }
    });
}

// ================= ПРОФИЛЬ =================
function loadProfile() {
    const nameEl = document.getElementById("user-name");
    const phoneEl = document.getElementById("user-phone");
    if (!nameEl || !phoneEl) return;
    const currentUser = JSON.parse(localStorage.getItem("currentUser"));
    if (currentUser) {
        nameEl.textContent = currentUser.name;
        phoneEl.textContent = currentUser.phone;
    } else {
        nameEl.textContent = "Гость";
        phoneEl.textContent = "+7 (000) 000-00-00";
    }
}

function setupLogout() {
    const logoutBtns = document.querySelectorAll(".btn-red[href='login.html']");
    logoutBtns.forEach(btn => btn.addEventListener("click", () => localStorage.removeItem("currentUser")));
}

function setupEditProfileForm() {
    const form = document.getElementById("edit-profile-form");
    if (!form) return;
    const nameInput = document.getElementById("edit-name");
    const phoneInput = document.getElementById("edit-phone");
    const currentUser = JSON.parse(localStorage.getItem("currentUser"));
    if (currentUser) { nameInput.value = currentUser.name; phoneInput.value = currentUser.phone; }
    form.addEventListener("submit", function(e) {
        e.preventDefault();
        if (!isValidPhone(phoneInput.value)) { showNotification("Ошибка: введите корректный номер телефона."); return; }
        if (currentUser) {
            currentUser.name = nameInput.value;
            currentUser.phone = phoneInput.value;
            localStorage.setItem("currentUser", JSON.stringify(currentUser));
            localStorage.setItem("registeredUser", JSON.stringify(currentUser));
            showNotification("Профиль обновлён!");
            setTimeout(() => { window.location.href = "profile.html"; }, 1000);
        }
    });
}

// ================= ИСТОРИЯ ЗАКАЗОВ =================
function loadOrders() {
    const ordersContainer = document.getElementById("orders-list");
    if (!ordersContainer) return;
    const currentUser = JSON.parse(localStorage.getItem("currentUser"));
    if (!currentUser) {
        ordersContainer.innerHTML = `<div class="order"><p>Войдите в аккаунт, чтобы увидеть заказы.</p></div>`;
        return;
    }
    let allOrders = JSON.parse(localStorage.getItem("orders")) || [];
    let userOrders = allOrders.filter(order => order.phone === currentUser.phone);
    if (userOrders.length === 0) {
        ordersContainer.innerHTML = `<div class="order"><p>У вас пока нет заказов.</p></div>`;
        return;
    }
    ordersContainer.innerHTML = userOrders.map((order) => {
        const originalIndex = allOrders.findIndex(o => o.number === order.number);
        return `
        <div class="order">
            <p>Заказ №${order.number} от ${order.date}</p>
            <p>Сумма: ${order.total} ₽</p>
            <p>Статус: <span class="ok">${order.status}</span></p>
            <button type="button" class="btn red" onclick="cancelOrder(${originalIndex})">Отменить</button>
        </div>
        `;
    }).join("");
}

// ================= ОФОРМЛЕНИЕ ЗАКАЗА =================
function setupCheckout() {
    const form = document.getElementById("checkout-form");
    if (!form) return;
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const totalSpan = document.getElementById("checkout-total");
    if (totalSpan) totalSpan.textContent = total;

    form.addEventListener("submit", function(e) {
        e.preventDefault();
        const currentUser = JSON.parse(localStorage.getItem("currentUser"));
        if (!currentUser) { showNotification("Ошибка: войдите в аккаунт, чтобы оформить заказ."); return; }
        if (cart.length === 0 || total === 0) { showNotification("Ошибка: корзина пуста."); return; }
        
        const card = document.getElementById("card").value.trim();
        const expiry = document.getElementById("expiry").value.trim();
        const cvv = document.getElementById("cvv").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();

        if (!card || !expiry || !cvv || !email || !phone) { showNotification("Ошибка: заполните все поля формы."); return; }
        const cardDigits = card.replace(/\s/g, '');
        if (cardDigits.length < 16 || isNaN(cardDigits)) { showNotification("Ошибка: номер карты должен содержать 16 цифр."); return; }
        const expiryRegex = /^(0[1-9]|1[0-2])\/\d{2}$/;
        if (!expiryRegex.test(expiry)) { showNotification("Ошибка: срок действия должен быть в формате ММ/ГГ."); return; }
        if (cvv.length !== 3 || isNaN(cvv)) { showNotification("Ошибка: CVV должен состоять из 3 цифр."); return; }
        if (!email.includes("@") || !email.includes(".")) { showNotification("Ошибка: введите корректный email."); return; }
        if (phone.replace(/\D/g, '').length < 10) { showNotification("Ошибка: введите корректный номер телефона."); return; }

        const orderNumber = Math.floor(Math.random() * 90000) + 10000;
        const newOrder = { number: orderNumber, date: new Date().toLocaleDateString("ru-RU"), total: total, status: "Оплачен", phone: currentUser.phone };
        let orders = JSON.parse(localStorage.getItem("orders")) || [];
        orders.unshift(newOrder);
        localStorage.setItem("orders", JSON.stringify(orders));
        localStorage.setItem("lastOrderNumber", orderNumber);
        localStorage.removeItem("cart");
        showNotification("Заказ оформлен!");
        setTimeout(() => { window.location.href = "success.html"; }, 1000);
    });
}

// ================= ОТМЕНА ЗАКАЗА =================
function cancelOrder(index) {
    let orders = JSON.parse(localStorage.getItem("orders")) || [];
    orders.splice(index, 1);
    localStorage.setItem("orders", JSON.stringify(orders));
    loadOrders();
    showNotification("Заказ отменён.");
}

// ================= ИНИЦИАЛИЗАЦИЯ =================
document.addEventListener("DOMContentLoaded", function() {
    if (document.getElementById("product-grid")) {
        renderProducts(products);
        document.getElementById("search-input")?.addEventListener("input", filterAndRender);
        document.getElementById("price-min")?.addEventListener("input", filterAndRender);
        document.getElementById("price-max")?.addEventListener("input", filterAndRender);
        document.getElementById("sort-select")?.addEventListener("change", filterAndRender);
        document.querySelectorAll(".filter-cat").forEach(cb => cb.addEventListener("change", filterAndRender));
        document.getElementById("apply-filters")?.addEventListener("click", function(e) { e.preventDefault(); filterAndRender(); });
    }

    setupLiveSearch(); // <-- ВКЛЮЧАЕМ ЖИВОЙ ПОИСК
    renderProductPage();
    setupRegisterForm();
    setupLoginForm();
    loadProfile();
    setupLogout();
    setupEditProfileForm();
    loadOrders();
    setupCheckout();
});