# Реестр контента

ТЗ, раздел 8: «Исполнитель сдаёт реестр: файл, автор или источник, лицензия».

Все персонажи, фоны, звуки и пиктограммы блоков созданы для этого проекта с нуля и не заимствованы у ScratchJr, CodeJr или других продуктов. Это рабочий набор: если заказчик решит заказать графику у художника (открытый вопрос ТЗ), строки реестра заменяются.

| Что | Где в коде | Автор / источник | Лицензия |
|---|---|---|---|
| Пиктограммы 28 блоков | `client/src/workspace/icons.tsx` | исполнитель | передаются заказчику, CC0 |
| Иконки интерфейса | `client/src/ui/Icon.tsx` | исполнитель | передаются заказчику, CC0 |
| Логотип (рабочий) | `client/src/ui/Logo.tsx`, `client/public/icon.svg` | исполнитель | передаётся заказчику, CC0 |
| Штампы-орнаменты (12) | `client/src/paint/stamps.ts` | исполнитель, по мотивам традиционных кыргызских орнаментов (общественное достояние) | CC0 |
| Вторые кадры анимации 14 персонажей | `client/src/library/characters.ts`, `FRAMES` | исполнитель | CC0 |
| Генератор QR-кодов | `qrcode-generator` (npm) | Kazuhiko Arase | MIT |
| Шрифт Nunito | `@fontsource/nunito` (npm) | Vernon Adams, Cyreal, Jacques Le Bailly | SIL Open Font License 1.1 |

## Персонажи (81)

Файл: `client/src/library/characters.ts`, SVG, нарисованы кодом. Автор: исполнитель. Лицензия: CC0, права передаются заказчику.

| id | категория | название (ru) | название (en) |
|---|---|---|---|
| `cat` | animals | Кошка | Cat |
| `dog` | animals | Собака | Dog |
| `rabbit` | animals | Кролик | Rabbit |
| `bear` | animals | Медведь | Bear |
| `panda` | animals | Панда | Panda |
| `fox` | animals | Лиса | Fox |
| `lion` | animals | Лев | Lion |
| `elephant` | animals | Слон | Elephant |
| `giraffe` | animals | Жираф | Giraffe |
| `monkey` | animals | Обезьяна | Monkey |
| `frog` | animals | Лягушка | Frog |
| `fish` | animals | Рыбка | Fish |
| `bird` | animals | Птичка | Bird |
| `chicken` | animals | Курица | Chicken |
| `duck` | animals | Утка | Duck |
| `owl` | animals | Сова | Owl |
| `penguin` | animals | Пингвин | Penguin |
| `snake` | animals | Змея | Snake |
| `turtle` | animals | Черепаха | Turtle |
| `butterfly` | animals | Бабочка | Butterfly |
| `cow` | animals | Корова | Cow |
| `sheep` | animals | Овца | Sheep |
| `goat` | animals | Коза | Goat |
| `pig` | animals | Свинка | Pig |
| `wolf` | animals | Волк | Wolf |
| `whale` | animals | Кит | Whale |
| `camel` | animals | Верблюд | Camel |
| `horse` | local | Конь | Horse |
| `yak` | local | Як | Yak |
| `eagle` | local | Беркут | Golden eagle |
| `yurt` | local | Юрта | Yurt |
| `komuz` | local | Комуз | Komuz |
| `kalpak` | local | Калпак | Kalpak |
| `boy_local` | local | Мальчик в калпаке | Boy in kalpak |
| `girl_local` | local | Девочка в платке | Girl in headscarf |
| `boorsok` | local | Боорсоки | Boorsok |
| `boy` | people | Мальчик | Boy |
| `girl` | people | Девочка | Girl |
| `teacher` | people | Учитель | Teacher |
| `grandpa` | people | Дедушка | Grandpa |
| `grandma` | people | Бабушка | Grandma |
| `baby` | people | Малыш | Baby |
| `doctor` | people | Врач | Doctor |
| `astronaut` | people | Космонавт | Astronaut |
| `robot` | people | Робот | Robot |
| `dragon` | fantasy | Дракон | Dragon |
| `unicorn` | fantasy | Единорог | Unicorn |
| `wizard` | fantasy | Волшебник | Wizard |
| `princess` | fantasy | Принцесса | Princess |
| `knight` | fantasy | Богатырь | Hero |
| `ghost` | fantasy | Привидение | Ghost |
| `monster` | fantasy | Монстрик | Monster |
| `alien` | fantasy | Инопланетянин | Alien |
| `car` | transport | Машина | Car |
| `bus` | transport | Автобус | Bus |
| `train` | transport | Паровоз | Train |
| `plane` | transport | Самолёт | Plane |
| `rocket` | transport | Ракета | Rocket |
| `boat` | transport | Кораблик | Boat |
| `bike` | transport | Велосипед | Bike |
| `helicopter` | transport | Вертолёт | Helicopter |
| `apple` | food | Яблоко | Apple |
| `banana` | food | Банан | Banana |
| `watermelon` | food | Арбуз | Watermelon |
| `carrot` | food | Морковка | Carrot |
| `bread` | food | Лепёшка | Bread |
| `cake` | food | Торт | Cake |
| `icecream` | food | Мороженое | Ice cream |
| `ball` | things | Мяч | Ball |
| `star` | things | Звезда | Star |
| `heart` | things | Сердце | Heart |
| `flower` | things | Цветок | Flower |
| `tree` | things | Дерево | Tree |
| `house` | things | Дом | House |
| `book` | things | Книга | Book |
| `clock` | things | Часы | Clock |
| `gift` | things | Подарок | Gift |
| `balloon` | things | Шарик | Balloon |
| `sun` | things | Солнце | Sun |
| `cloud` | things | Облако | Cloud |
| `pencil` | things | Карандаш | Pencil |

## Фоны (22)

Файл: `client/src/library/backgrounds.ts`, SVG 4:3. Автор: исполнитель. Лицензия: CC0.

| id | название (ru) | название (en) |
|---|---|---|
| `park` | Парк | Park |
| `forest` | Лес | Forest |
| `classroom` | Класс | Classroom |
| `room` | Комната | Bedroom |
| `city` | Город | City |
| `beach` | Пляж | Beach |
| `underwater` | Под водой | Underwater |
| `space` | Космос | Space |
| `moon` | Луна | Moon |
| `desert` | Пустыня | Desert |
| `winter` | Зима | Winter |
| `mountains` | Горы | Mountains |
| `jailoo` | Жайлоо | Summer pasture |
| `lake` | Озеро | Lake |
| `farm` | Ферма | Farm |
| `night` | Ночь | Night |
| `playground` | Детская площадка | Playground |
| `stadium` | Стадион | Stadium |
| `castle` | Замок | Castle |
| `garden` | Сад | Garden |
| `sea` | Море | Sea |
| `autumn` | Осень | Autumn |

## Звуки (22)

Файлы: `client/public/sounds/*.mp3`, до 16 КБ каждый. Синтезированы скриптом `tools/gen_sounds.py` (без записей и сэмплов из чужих библиотек). Автор: исполнитель. Лицензия: CC0.

| файл | название (ru) | название (en) |
|---|---|---|
| `sounds/pop.mp3` | Хлоп-пузырь | Pop |
| `sounds/clap.mp3` | Хлопок | Clap |
| `sounds/bell.mp3` | Звонок | Bell |
| `sounds/jump.mp3` | Прыжок | Jump |
| `sounds/boing.mp3` | Пружинка | Boing |
| `sounds/drum.mp3` | Барабан | Drum |
| `sounds/whistle.mp3` | Свисток | Whistle |
| `sounds/laser.mp3` | Лазер | Laser |
| `sounds/splash.mp3` | Всплеск | Splash |
| `sounds/meow.mp3` | Мяу | Meow |
| `sounds/woof.mp3` | Гав | Woof |
| `sounds/moo.mp3` | Му | Moo |
| `sounds/chirp.mp3` | Чик-чирик | Chirp |
| `sounds/horse.mp3` | Ржание | Neigh |
| `sounds/komuz.mp3` | Мелодия комуза | Komuz tune |
| `sounds/win.mp3` | Победа | Victory |
| `sounds/note_do.mp3` | До | Do |
| `sounds/note_re.mp3` | Ре | Re |
| `sounds/note_mi.mp3` | Ми | Mi |
| `sounds/note_fa.mp3` | Фа | Fa |
| `sounds/note_sol.mp3` | Соль | Sol |
| `sounds/note_la.mp3` | Ля | La |

## Файлы из админ-панели

Персонажи, фоны и звуки, загруженные через `/admin` → «Библиотека», в этот реестр не попадают автоматически. Каждый такой файл нужно дописать сюда с автором и лицензией.
