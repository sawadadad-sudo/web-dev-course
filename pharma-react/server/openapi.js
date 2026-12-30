const json = schema => ({ content: { 'application/json': { schema } } });
const secured = [{ bearerAuth: [] }];
const err = d => ({ description: d, ...json({ $ref: '#/components/schemas/Error' }) });

export const openapi = {
  openapi: '3.0.3',
  info: { title: 'ФармаМаркет API', version: '1.0.0', description: 'API интернет-аптеки' },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', description: 'Токен из POST /login' } },
    schemas: {
      Error: { type: 'object', properties: { error: { type: 'string' } } },
      Product: { type: 'object', properties: {
        id: { type: 'integer' }, name: { type: 'string', example: 'Атаракс 25 мг' }, price: { type: 'integer', example: 450 },
        category: { type: 'string', example: 'pain' }, img: { type: 'string' }, prescription: { type: 'boolean' },
        description: { type: 'string' }, contraindications: { type: 'string' }, sideEffects: { type: 'string' } } },
      Credentials: { type: 'object', required: ['phone', 'password'], properties: {
        phone: { type: 'string', example: '79990000000' }, password: { type: 'string', example: 'demo1234' } } },
      Register: { type: 'object', required: ['name', 'phone', 'password'], properties: {
        name: { type: 'string', example: 'Иван' }, phone: { type: 'string', example: '79991112233' }, password: { type: 'string', example: '1234' } } },
      Profile: { type: 'object', required: ['name', 'phone'], properties: { name: { type: 'string' }, phone: { type: 'string' } } },
      Session: { type: 'object', properties: { token: { type: 'string' }, user: { $ref: '#/components/schemas/Profile' } } },
      NewOrder: { type: 'object', required: ['items'], properties: { items: { type: 'array', items: { type: 'object',
        properties: { name: { type: 'string', example: 'Атаракс' }, quantity: { type: 'integer', example: 2 } } } } } },
      Order: { type: 'object', properties: { number: { type: 'integer' }, date: { type: 'string' }, status: { type: 'string' }, total: { type: 'integer' } } },
    },
  },
  paths: {
    '/products': { get: { tags: ['Товары'], summary: 'Список товаров', responses: {
      200: { description: 'OK', ...json({ type: 'array', items: { $ref: '#/components/schemas/Product' } }) } } } },
    '/register': { post: { tags: ['Пользователи'], summary: 'Регистрация',
      requestBody: { required: true, ...json({ $ref: '#/components/schemas/Register' }) },
      responses: { 201: { description: 'Создан' }, 400: err('Неверные данные'), 409: err('Телефон занят') } } },
    '/login': { post: { tags: ['Пользователи'], summary: 'Вход, возвращает токен',
      requestBody: { required: true, ...json({ $ref: '#/components/schemas/Credentials' }) },
      responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Session' }) }, 401: err('Неверный пароль') } } },
    '/me': { put: { tags: ['Пользователи'], summary: 'Изменить профиль', security: secured,
      requestBody: { required: true, ...json({ $ref: '#/components/schemas/Profile' }) },
      responses: { 200: { description: 'OK', ...json({ $ref: '#/components/schemas/Profile' }) }, 400: err('Неверные данные'), 401: err('Нет токена'), 409: err('Телефон занят') } } },
    '/cart': { get: { tags:['Заказы'], summary:'Моя корзина',security:secured,
      responses:{200:{description:'Список товаров покупателя'},401:err('Нет токена')} } },
    '/cart/{id}': {
      parameters:[{name:'id',in:'path',required:true,schema:{type:'integer'}}],
      post:{tags:['Заказы'],summary:'Добавить одну упаковку',security:secured,responses:{200:{description:'Корзина обновлена'},409:err('Недостаточно товара')}},
      put:{tags:['Заказы'],summary:'Установить количество',security:secured,
        requestBody:{required:true,...json({type:'object',properties:{quantity:{type:'integer',minimum:1,maximum:99}}})},
        responses:{200:{description:'Корзина обновлена'}}},
      delete:{tags:['Заказы'],summary:'Удалить товар из корзины',security:secured,responses:{200:{description:'Корзина обновлена'}}}
    },
    '/orders': {
      get: { tags: ['Заказы'], summary: 'Мои заказы', security: secured, responses: {
        200: { description: 'OK', ...json({ type: 'array', items: { $ref: '#/components/schemas/Order' } }) }, 401: err('Нет токена') } },
      post: { tags: ['Заказы'], summary: 'Оформить текущую корзину покупателя', security: secured,
        requestBody: { required: true, ...json({ $ref: '#/components/schemas/NewOrder' }) },
        responses: { 201: { description: 'Создан' }, 400: err('Неверная корзина'), 401: err('Нет токена') } } },
    '/orders/{id}': { delete: { tags: ['Заказы'], summary: 'Отменить свой заказ', security: secured,
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
      responses: { 204: { description: 'Удалён' }, 401: err('Нет токена'), 404: err('Не найден') } } },
    '/recipes': { post: { tags: ['Заказы'], summary: 'Загрузить фото рецепта (PNG или JPG до 5 МБ)', security: secured,
      requestBody: { required: true, content: { 'image/png': { schema: { type: 'string', format: 'binary' } }, 'image/jpeg': { schema: { type: 'string', format: 'binary' } } } },
      responses: { 201: { description: 'Сохранён' }, 400: err('Неверный файл'), 401: err('Нет токена') } } },
  },
};
