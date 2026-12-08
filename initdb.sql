-- Таблиця речей. Скрипт виконується один раз: коли PostgreSQL створює порожню базу в томі db-data.
CREATE TABLE inventory (
    -- ідентифікатор формує база: 1, 2, 3 …; клієнт його не передає і не змінює
    id             INTEGER      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- назва обов'язкова і не може складатися лише з пробілів
    name           VARCHAR(100) NOT NULL CHECK (btrim(name) <> ''),
    -- опис необов'язковий: порожній рядок означає «без опису»
    description    TEXT         NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
    -- ім'я файлу фото в директорії фото (NULL — фото ще немає) і його тип
    photo_filename VARCHAR(64)  UNIQUE,
    photo_mime     VARCHAR(20)  CHECK (photo_mime IN ('image/jpeg', 'image/png', 'image/gif', 'image/webp')),
    -- дату ставить база
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    -- ім'я файлу і тип або обидва є, або обох немає
    CHECK ((photo_filename IS NULL) = (photo_mime IS NULL))
);
