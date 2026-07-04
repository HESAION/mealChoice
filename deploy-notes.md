# Заметки по развёртыванию (кэширование)

В проекте нет серверной конфигурации — локально используется `python3 -m http.server`
(без кэш-заголовков, браузер делает условную ревалидацию по Last-Modified).
Если приложение будет развёрнуто на реальном сервере, добавьте длительное
кэширование для картинок. Файлы `images/**/*.webp` привязаны к id блюда и
при замене содержимого меняйте имя файла (или добавляйте `?v=2` к пути в JSON).

## nginx

```nginx
location /images/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
location ~* \.(json|js|css|html)$ {
    add_header Cache-Control "no-cache";
}
```

## Netlify / Cloudflare Pages (`_headers`)

```
/images/*
  Cache-Control: public, max-age=31536000, immutable

/*.json
  Cache-Control: no-cache
```

HTML/JS/CSS/JSON оставлены с `no-cache` (условная ревалидация), чтобы правки
кода и данных подхватывались сразу без версионирования.
