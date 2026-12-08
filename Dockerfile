# Образ для розробки: Node.js 24 на легкому Alpine Linux
FROM node:24-alpine

WORKDIR /usr/src/app

# Спершу лише package*.json і встановлення залежностей (шар кешується).
# Ставимо й devDependencies: у контейнері для розробки потрібен nodemon
COPY package*.json ./
RUN npm ci

# Решта файлів проєкту (крім перелічених у .dockerignore).
# Під час розробки compose.yaml накриває їх прив'язаним томом з вашого диска
COPY . .

EXPOSE 8080 9229

# Запуск без nodemon (команду для розробки задає compose.yaml)
CMD node server.js --host "$SERVER_HOST" --port "$SERVER_PORT" --cache "$PHOTO_DIR"
