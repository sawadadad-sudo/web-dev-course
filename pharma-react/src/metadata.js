const titles = {
  '/': 'ФармаМаркет — каталог интернет-аптеки', '/catalog': 'Каталог товаров и цены',
  '/favorites':'Избранное','/notifications':'Уведомления','/support':'Поддержка',
  '/cart': 'Корзина', '/login': 'Вход', '/register': 'Регистрация', '/profile': 'Личный кабинет',
  '/profile/edit': 'Изменение профиля', '/checkout': 'Оформление заказа', '/success': 'Заказ оформлен'
};

export function updateMetadata(path, products) {
  const product = products.find(p => path === '/product/' + p.id);
  const title = product?.name || (path.startsWith('/admin') && 'Панель управления') || titles[path] || 'Страница не найдена';
  document.title = path === '/' ? title : title + ' | ФармаМаркет';
  document.querySelector('meta[name=description]').content = product
    ? product.name + ' — цена ' + product.price + ' ₽. Информация о товаре в учебной интернет-аптеке ФармаМаркет.'
    : path === '/catalog' ? 'Каталог ФармаМаркет. Ищите товары по названию, выбирайте категории, задавайте диапазон цен и сравнивайте предложения.'
    : 'ФармаМаркет — учебная интернет-аптека. Поиск товаров по названию и категории, цены и карточки товаров.';
  let robots = document.querySelector('meta[name=robots]');
  if (!robots) {
    robots = document.createElement('meta');
    robots.name = 'robots';
    document.head.append(robots);
  }
  robots.content = product || ['/', '/catalog'].includes(path) ? 'index,follow' : 'noindex,follow';
}
