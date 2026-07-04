# Картинки блюд

Приложение использует оптимизированные файлы `images/<id>.webp` (~800px, WebP).
Исходные тяжёлые фото хранятся в `_originals/` — приложение их не загружает,
это резервная копия.

Если файла нет, на карточке автоматически показывается нейтральная заглушка
вместо сломанной картинки — можно докладывать файлы постепенно.

## Как добавить/заменить картинку

1. Скачайте фото (Pexels / Pixabay / Unsplash / Openverse — свободные лицензии).
2. Положите его как `images/_originals/<id>.jpg` (имя = id блюда из таблицы ниже).
3. Запустите `./optimize-images.sh` из корня проекта — рядом появится
   оптимизированный `<id>.webp`, который и подхватит приложение.

## Список файлов

Имя исходника — ровно как в таблице (расширение `.jpg`), класть в `_originals/`.

| Файл (положить в images/) | Блюдо |
|---|---|
| `borsch.jpg` | Борщ |
| `pasta-carbonara.jpg` | Паста Карбонара |
| `greek-salad.jpg` | Греческий салат |
| `chicken-curry.jpg` | Куриное карри |
| `omelette.jpg` | Омлет с овощами |
| `beef-stir-fry.jpg` | Говядина в воке с овощами |
| `pancakes.jpg` | Блины |
| `scrambled-eggs-tomato.jpg` | Яичница с помидорами |
| `cheese-omelette.jpg` | Омлет с сыром |
| `shakshuka.jpg` | Шакшука |
| `cottage-cheese-pancakes.jpg` | Сырники |
| `french-toast.jpg` | Французские тосты |
| `avocado-egg-toast.jpg` | Тост с авокадо и яйцом |
| `rice-porridge.jpg` | Рисовая каша |
| `semolina-porridge.jpg` | Манная каша |
| `banana-pancakes.jpg` | Банановые панкейки |
| `breakfast-burrito.jpg` | Буррито на завтрак |
| `chicken-noodle-soup.jpg` | Куриный суп с лапшой |
| `lentil-soup.jpg` | Суп из красной чечевицы |
| `mushroom-cream-soup.jpg` | Грибной крем-суп |
| `pumpkin-cream-soup.jpg` | Тыквенный крем-суп |
| `cheese-soup-chicken.jpg` | Сырный суп с курицей |
| `tomato-soup.jpg` | Томатный суп |
| `meatball-soup.jpg` | Суп с фрикадельками |
| `vegetable-soup.jpg` | Овощной суп |
| `bean-soup.jpg` | Фасолевый суп |
| `chicken-rice.jpg` | Курица с рисом |
| `chicken-mushroom-cream.jpg` | Курица с грибами в сливочном соусе |
| `chicken-baked-potato.jpg` | Курица с картофелем в духовке |
| `chicken-teriyaki.jpg` | Курица терияки с рисом |
| `beef-goulash.jpg` | Гуляш из говядины |
| `beef-meatballs.jpg` | Тефтели с рисом |
| `pork-potato.jpg` | Свинина с картофелем |
| `pasta-bolognese.jpg` | Паста Болоньезе |
| `pasta-chicken-cream.jpg` | Паста с курицей в сливочном соусе |
| `pasta-mushroom.jpg` | Паста с грибами |
| `fried-rice-chicken.jpg` | Жареный рис с курицей и овощами |
| `stuffed-peppers.jpg` | Фаршированные перцы |
| `cabbage-rolls-lazy.jpg` | Ленивые голубцы |
| `chicken-cutlets.jpg` | Куриные котлеты |
| `salmon-potato.jpg` | Лосось с картофелем в духовке |
| `shrimp-rice.jpg` | Рис с креветками и овощами |
| `vegetable-curry.jpg` | Овощное карри с нутом |
| `quesadilla-chicken.jpg` | Кесадилья с курицей |
| `mashed-potatoes.jpg` | Картофельное пюре |
| `buckwheat-onion.jpg` | Гречка с луком |
| `rice-vegetables.jpg` | Рис с овощами |
| `bulgur-vegetables.jpg` | Булгур с овощами |
| `baked-potato.jpg` | Картофель по-деревенски |
| `roasted-vegetables.jpg` | Овощи в духовке |
| `cauliflower-cheese.jpg` | Цветная капуста под сыром |
| `broccoli-garlic.jpg` | Брокколи с чесноком |
| `olivier.jpg` | Оливье |
| `caesar-chicken.jpg` | Цезарь с курицей |
| `tuna-salad.jpg` | Салат с тунцом и яйцом |
| `cucumber-tomato.jpg` | Салат из огурцов и помидоров |
| `beetroot-garlic.jpg` | Свекольный салат с чесноком |
| `cabbage-carrot.jpg` | Салат из капусты и моркови |
| `chicken-corn-salad.jpg` | Салат с курицей и кукурузой |
| `chickpea-vegetable-salad.jpg` | Салат с нутом и овощами |
| `warm-potato-salad.jpg` | Тёплый картофельный салат |
| `hot-sandwiches.jpg` | Горячие бутерброды с сыром и помидором |
| `lavash-chicken-roll.jpg` | Рулет из лаваша с курицей |
| `garlic-cheese-toast.jpg` | Гренки с чесноком и сыром |
| `stuffed-eggs.jpg` | Фаршированные яйца с тунцом |
| `hummus-quick.jpg` | Быстрый хумус |
| `quesadilla-cheese.jpg` | Сырная кесадилья |
| `apple-charlotte.jpg` | Шарлотка с яблоками |
| `banana-bread.jpg` | Банановый хлеб |
| `cottage-cheese-casserole.jpg` | Творожная запеканка |
| `chocolate-cookies.jpg` | Шоколадное печенье |
| `berry-yogurt-dessert.jpg` | Йогуртовый десерт с ягодами |
| `baked-apples.jpg` | Запечённые яблоки с мёдом |
| `chocolate-pancakes.jpg` | Шоколадные панкейки |
