-- ─────────────────────────────────────────────────────────────────────────────
-- Talia Coffee Shop — Database Schema + Seed Data
-- MySQL 8.0 | Database: raja_coffee_shop
--
-- ⚠️  SANITISED FOR REPOSITORY:
--   • admin_users   — placeholder credentials only (change before use)
--   • purchases / purchase_items / contact_messages — fictional dummy data
--   • newsletter_subscribers — empty (no real emails)
--   • team_members  — real names kept, photo URLs point to /uploads/team/
--     (actual photos are excluded from git via .gitignore)
--
-- Usage:
--   mysql -u <user> -p raja_coffee_shop < database/schema.sql
-- ─────────────────────────────────────────────────────────────────────────────

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";
SET NAMES utf8mb4;

-- ─── admin_users ─────────────────────────────────────────────────────────────
CREATE TABLE `admin_users` (
  `admin_id`      int          NOT NULL,
  `email`         varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `full_name`     varchar(150) DEFAULT NULL,
  `is_active`     tinyint(1)   DEFAULT '1',
  `last_login`    timestamp    NULL DEFAULT NULL,
  `created_at`    timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

-- ⚠️  Change email and password before deploying to production.
-- Note: auth.js currently compares password_hash as plain text.
-- Replace with bcrypt hashing before going live.
INSERT INTO `admin_users` VALUES
(1, 'admin@coffeeshop.com', 'CHANGE_ME', 'Talia Admin', 1, NULL, '2026-06-09 12:54:36');

-- ─── business_hours ──────────────────────────────────────────────────────────
CREATE TABLE `business_hours` (
  `hours_id`   int         NOT NULL,
  `store_id`   int         NOT NULL DEFAULT '1',
  `day_label`  varchar(50) NOT NULL,
  `open_time`  varchar(20) DEFAULT NULL,
  `close_time` varchar(20) DEFAULT NULL,
  `is_closed`  tinyint(1)  NOT NULL DEFAULT '0',
  `sort_order` int         DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `business_hours` VALUES
(1, 1, 'Monday – Friday', '9:00 AM', '7:00 PM', 0, 1),
(2, 1, 'Saturday',        NULL,       NULL,       1, 2),
(3, 1, 'Sunday',          NULL,       NULL,       1, 3);

-- ─── categories ──────────────────────────────────────────────────────────────
CREATE TABLE `categories` (
  `category_id` int          NOT NULL,
  `name`        varchar(100) NOT NULL,
  `color_class` varchar(100) DEFAULT NULL,
  `sort_order`  int          DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `categories` VALUES
(1, 'Espresso',   'bg-amber-100 text-amber-800',  1),
(2, 'Drip',       'bg-blue-100 text-blue-800',    2),
(3, 'Pod',        'bg-green-100 text-green-800',  3),
(4, 'Manual',     'bg-purple-100 text-purple-800',4),
(5, 'Commercial', 'bg-red-100 text-red-800',      5);

-- ─── contact_messages ────────────────────────────────────────────────────────
CREATE TABLE `contact_messages` (
  `message_id`   int          NOT NULL,
  `full_name`    varchar(150) NOT NULL,
  `email`        varchar(150) NOT NULL,
  `message`      text         NOT NULL,
  `is_read`      tinyint(1)   DEFAULT '0',
  `submitted_at` timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

-- Sample contact messages (fictional)
INSERT INTO `contact_messages` VALUES
(1, 'Sample Customer', 'customer1@example.com', 'Do you have espresso machines in stock?', 0, '2026-06-11 09:44:41'),
(2, 'Sample Customer 2', 'customer2@example.com', 'I would like to enquire about your drip coffee range.', 0, '2026-06-11 09:54:36');

-- ─── milestones ──────────────────────────────────────────────────────────────
CREATE TABLE `milestones` (
  `milestone_id`   int  NOT NULL,
  `milestone_year` year NOT NULL,
  `description`    text NOT NULL,
  `sort_order`     int  DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `milestones` VALUES
(1, '2020', 'Talia Coffee Shop was born in the heart of Fanar, Lebanon — a passion project among coffee enthusiasts who believed every home deserved a perfect cup.', 1),
(2, '2021', 'Grew into one of Lebanon\'s most trusted destinations for premium coffee machines, serving thousands of customers across the country.', 2),
(3, '2022', 'Expanded our catalog to cover every taste and budget, partnering with top international coffee machine brands.', 3),
(4, '2023', 'Launched online ordering, making world-class coffee equipment accessible to every corner of Lebanon.', 4),
(5, '2024', 'Crossed a major milestone in customer satisfaction and launched our Expert Picks program to guide every coffee lover to their perfect machine.', 5);

-- ─── newsletter_subscribers ──────────────────────────────────────────────────
CREATE TABLE `newsletter_subscribers` (
  `subscriber_id` int          NOT NULL,
  `email`         varchar(150) NOT NULL,
  `is_active`     tinyint(1)   DEFAULT '1',
  `subscribed_at` timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

-- (no seed data — subscriber list is not included in the repository)

-- ─── products ────────────────────────────────────────────────────────────────
CREATE TABLE `products` (
  `product_id`  varchar(36)    NOT NULL,
  `name`        varchar(200)   NOT NULL,
  `description` text,
  `price`       decimal(10,2)  NOT NULL,
  `category_id` int            DEFAULT NULL,
  `image_url`   text,
  `in_stock`    tinyint(1)     NOT NULL DEFAULT '1',
  `is_featured` tinyint(1)     NOT NULL DEFAULT '0',
  `is_deleted`  tinyint(1)     NOT NULL DEFAULT '0',
  `created_at`  timestamp      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  timestamp      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `products` VALUES
('07a8b9c0-e1f2-3456-abcd-567890123456', 'Keurig K-Elite',
 'The Keurig K-Elite brews a strong cup on demand, with iced coffee mode, 5 brew sizes, and a 75oz removable water reservoir. Temperature control and a programmable quiet mode make it the perfect office or household companion.',
 189.99, 3, '/uploads/products/Keurig-K-Elite-1781161784666.jpeg', 1, 0, 0, '2026-06-09 12:54:01', '2026-06-13 21:28:44'),

('18b9c0d1-f2a3-4567-bcde-678901234567', 'Hario V60 Starter Set',
 'The Hario V60 is the world\'s most popular pour-over dripper, used by championship baristas. The spiral ridges and single large hole allow maximum control over pour rate and extraction, revealing complex flavors in lighter roasted coffees.',
 34.99, 4, '/uploads/products/Hario-V60-Starter-Set-1781161795102.jpeg', 1, 0, 0, '2026-06-09 12:54:01', '2026-06-11 07:18:56'),

('29c0d1e2-a3b4-5678-cdef-789012345678', 'Gaggia Classic Pro',
 'The Gaggia Classic Pro is a cult-favorite semi-automatic machine, beloved for its commercial-style 58mm portafilter, industrial-grade solenoid valve, and the ability to produce restaurant-quality espresso.',
 449.99, 1, '/uploads/products/Gaggia-Classic-Pro-1781161804387.jpeg', 1, 0, 0, '2026-06-09 12:54:01', '2026-06-11 07:18:56'),

('30d1e2f3-b4c5-6789-defa-890123456789', 'Mr. Coffee 12-Cup Drip',
 'The Mr. Coffee 12-Cup Drip Maker delivers a reliable, clean pot every morning with its optimal brew temperature, delay brew programming, and pause & pour feature. Simple, durable, and perfect for busy households.',
 39.99, 2, '/uploads/products/Mr--Coffee-12-Cup-Drip-1781161814412.jpeg', 1, 0, 0, '2026-06-09 12:54:01', '2026-06-11 07:18:56'),

('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'DeLonghi Magnifica Evo',
 'The DeLonghi Magnifica Evo is a fully automatic espresso machine with an integrated grinder, one-touch cappuccino, and LatteCrema technology. Perfect for the home barista who demands consistent, café-quality espresso at the press of a button.',
 599.99, 1, '/uploads/products/DeLonghi-Magnifica-Evo-1781161835238.jpeg', 0, 1, 0, '2026-06-09 12:54:01', '2026-06-17 05:31:25'),

('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Breville Barista Express',
 'The Barista Express delivers third wave specialty coffee at home, from bean to espresso in under 60 seconds. Features a built-in conical burr grinder, digital temperature control (PID), and professional micro-foam steam wand for latte art.',
 699.99, 1, '/uploads/products/Breville-Barista-Express-1781161843479.jpeg', 1, 1, 0, '2026-06-09 12:54:01', '2026-06-13 21:28:44'),

('c3d4e5f6-a7b8-9012-cdef-123456789012', 'Nespresso Vertuo Plus',
 'Experience 5 different coffee sizes with the Nespresso Vertuo Plus. Its unique Centrifusion technology reads each pod barcode and spins up to 7,000 RPM to deliver a perfect cup every time — from espresso to full mug.',
 199.99, 3, '/uploads/products/Gaggia-Classic-Pro-1781161854419.jpeg', 1, 1, 0, '2026-06-09 12:54:01', '2026-06-13 21:28:44'),

('d4e5f6a7-b8c9-0123-defa-234567890123', 'Technivorm Moccamaster',
 'Handmade in the Netherlands, the Moccamaster is the gold standard for drip coffee. It brews 10 cups in just 6 minutes using SCAA-certified 200°F water, a copper heating element, and a precise flow rate for unmatched extraction clarity.',
 329.99, 2, '/uploads/products/Technivorm-Moccamaster--1781161899068.jpeg', 1, 0, 0, '2026-06-09 12:54:01', '2026-06-13 21:28:44'),

('e5f6a7b8-c9d0-1234-efab-345678901234', 'Chemex Classic 6-Cup',
 'The iconic Chemex combines science and art in a single hourglass form. Using proprietary Chemex-bonded filters, it produces a clean, sediment-free cup that highlights the nuanced flavors in your favorite single-origin beans.',
 44.99, 4, '/uploads/products/Chemex-Classic-6-Cup-1781161874836.jpeg', 0, 0, 0, '2026-06-09 12:54:01', '2026-06-13 21:30:54'),

('f6a7b8c9-d0e1-2345-fabc-456789012345', 'La Marzocco Linea Mini',
 'Bring the legendary La Marzocco café experience home. The Linea Mini features dual boilers for simultaneous espresso and steam, a PID temperature controller, and the iconic commercial group head from Florence, Italy.',
 5999.99, 5, '/uploads/products/La-Marzocco-Linea-Mini-1781162669280.jpeg', 1, 0, 0, '2026-06-09 12:54:01', '2026-06-11 07:24:34');

-- ─── purchases ───────────────────────────────────────────────────────────────
CREATE TABLE `purchases` (
  `purchase_id`      int           NOT NULL,
  `customer_name`    varchar(150)  DEFAULT NULL,
  `customer_email`   varchar(150)  DEFAULT NULL,
  `customer_phone`   varchar(50)   DEFAULT NULL,
  `customer_address` text,
  `total_amount`     decimal(10,2) NOT NULL,
  `status`           varchar(50)   DEFAULT 'pending',
  `notes`            text,
  `purchased_at`     timestamp     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       timestamp     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

-- Sample orders (fictional customers — no real PII)
INSERT INTO `purchases` VALUES
(1, 'Alice Sample',   'alice@example.com',   '+961 3 000 001', 'Beirut, Lebanon',          5999.99, 'delivered',  NULL, '2026-06-10 13:35:29', '2026-06-10 13:36:12'),
(2, 'Bob Sample',     'bob@example.com',     '+961 3 000 002', 'Fanar, Metn, Lebanon',     449.99,  'delivered',  NULL, '2026-06-11 07:15:10', '2026-06-12 08:30:51'),
(3, 'Carol Sample',   'carol@example.com',   '+961 3 000 003', 'Jounieh, Lebanon',         699.99,  'shipped',    NULL, '2026-06-11 09:22:30', '2026-06-12 08:30:47'),
(4, 'David Sample',   'david@example.com',   '+961 3 000 004', 'Mansourieh, Lebanon',     1799.97,  'confirmed',  NULL, '2026-06-11 09:55:44', '2026-06-12 08:30:40'),
(5, 'Eve Sample',     'eve@example.com',     '+961 3 000 005', 'Dbayeh, Lebanon',         1319.96,  'shipped',    NULL, '2026-06-11 14:38:00', '2026-06-12 08:30:37'),
(6, 'Frank Sample',   'frank@example.com',   '+961 3 000 006', 'Antelias, Lebanon',        599.97,  'confirmed',  NULL, '2026-06-11 18:20:12', '2026-06-12 08:30:34'),
(7, 'Grace Sample',   'grace@example.com',   '+961 3 000 007', 'Achrafieh, Beirut',        379.98,  'pending',    NULL, '2026-06-12 09:29:54', '2026-06-12 09:29:54'),
(8, 'Henry Sample',   'henry@example.com',   '+961 3 000 008', 'Hazmieh, Lebanon',         224.95,  'pending',    NULL, '2026-06-13 21:30:54', '2026-06-13 21:30:54'),
(9, 'Irene Sample',   'irene@example.com',   '+961 3 000 009', 'Awkar, Lebanon',          1799.97,  'shipped',    NULL, '2026-06-17 05:31:25', '2026-06-17 05:34:02');

-- ─── purchase_items ──────────────────────────────────────────────────────────
CREATE TABLE `purchase_items` (
  `item_id`           int           NOT NULL,
  `purchase_id`       int           NOT NULL,
  `product_id`        varchar(36)   NOT NULL,
  `product_name`      varchar(200)  NOT NULL,
  `product_image_url` text,
  `unit_price`        decimal(10,2) NOT NULL,
  `quantity`          int           NOT NULL DEFAULT '1',
  `subtotal`          decimal(10,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `purchase_items` VALUES
(1, 1, 'f6a7b8c9-d0e1-2345-fabc-456789012345', 'La Marzocco Linea Mini',    '/uploads/products/La-Marzocco-Linea-Mini-1781162669280.jpeg', 5999.99, 1, 5999.99),
(2, 2, '29c0d1e2-a3b4-5678-cdef-789012345678', 'Gaggia Classic Pro',         '/uploads/products/Gaggia-Classic-Pro-1781161804387.jpeg',     449.99,  1,  449.99),
(3, 3, 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Breville Barista Express',   '/uploads/products/Breville-Barista-Express-1781161843479.jpeg',699.99,  1,  699.99),
(4, 4, 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'DeLonghi Magnifica Evo',     '/uploads/products/DeLonghi-Magnifica-Evo-1781161835238.jpeg',  599.99,  3, 1799.97),
(5, 5, 'd4e5f6a7-b8c9-0123-defa-234567890123', 'Technivorm Moccamaster',     '/uploads/products/Technivorm-Moccamaster--1781161899068.jpeg', 329.99,  4, 1319.96),
(6, 6, 'c3d4e5f6-a7b8-9012-cdef-123456789012', 'Nespresso Vertuo Plus',      '/uploads/products/Gaggia-Classic-Pro-1781161854419.jpeg',     199.99,  3,  599.97),
(7, 7, '07a8b9c0-e1f2-3456-abcd-567890123456', 'Keurig K-Elite',             '/uploads/products/Keurig-K-Elite-1781161784666.jpeg',         189.99,  2,  379.98),
(8, 8, 'e5f6a7b8-c9d0-1234-efab-345678901234', 'Chemex Classic 6-Cup',       '/uploads/products/Chemex-Classic-6-Cup-1781161874836.jpeg',    44.99,  5,  224.95),
(9, 9, 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'DeLonghi Magnifica Evo',     '/uploads/products/DeLonghi-Magnifica-Evo-1781161835238.jpeg',  599.99,  3, 1799.97);

-- ─── store ───────────────────────────────────────────────────────────────────
CREATE TABLE `store` (
  `store_id`          int          NOT NULL,
  `store_name`        varchar(150) NOT NULL DEFAULT 'Talia Coffee Shop',
  `tagline`           varchar(255) DEFAULT NULL,
  `about_short`       text,
  `about_long`        text,
  `mission_statement` text,
  `why_fanar`         text,
  `address`           varchar(255) DEFAULT NULL,
  `city`              varchar(100) DEFAULT NULL,
  `country`           varchar(100) DEFAULT NULL,
  `phone`             varchar(50)  DEFAULT NULL,
  `email`             varchar(150) DEFAULT NULL,
  `map_embed_url`     text,
  `hero_image_url`    text,
  `about_image_url`   text,
  `founded_year`      int          DEFAULT NULL,
  `created_at`        timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `store` VALUES
(1, 'Talia Coffee Shop', 'The Perfect Cup Starts Here',
 'Born in 2020 in the heart of Fanar, Lebanon, Talia Coffee Shop was founded on a single belief — that every person deserves a truly exceptional cup of coffee at home.',
 'From our base in Fanar, we set out to bridge the gap between professional café-quality brewing and the everyday home kitchen. We carefully curate every machine in our collection, selecting only brands and models that meet our high standards for performance, durability, and taste. We are a team of coffee lovers, technologists, and customer-first thinkers. Since our founding, we have helped thousands of customers across Lebanon discover the joy of crafting their perfect brew.',
 'To make world-class coffee accessible to every home in Lebanon, backed by honest expertise, genuine service, and a love for the craft.',
 'Fanar has always been a community built on craftsmanship and pride in quality — values that run through everything we do. Rooted in this neighborhood since day one, we have grown alongside our customers, listening to their needs and expanding our catalog to meet every taste and budget.',
 'Fanar, Metn', 'Fanar', 'Lebanon',
 '+961 3 000 000',
 'info@coffeeshop.com',
 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3311.5!2d35.5784!3d33.8869!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x151f178ab7f74d1b%3A0x6b3a3a3a3a3a3a3a!2sFanar%2C%20Lebanon!5e0!3m2!1sen!2slb!4v1620000000000!5m2!1sen!2slb',
 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1600&auto=format&fit=crop&q=80',
 'https://images.unsplash.com/photo-1511537190424-bbbab87ac5eb?w=800&auto=format&fit=crop&q=80',
 2020, '2026-06-09 12:52:31', '2026-06-10 08:42:32');

-- ─── store_features ──────────────────────────────────────────────────────────
CREATE TABLE `store_features` (
  `feature_id`  int          NOT NULL,
  `icon_name`   varchar(100) DEFAULT NULL,
  `title`       varchar(150) NOT NULL,
  `description` text,
  `sort_order`  int          DEFAULT '0',
  `is_active`   tinyint(1)   DEFAULT '1'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

INSERT INTO `store_features` VALUES
(1, 'Zap',    'Expert Picks',   'Curated by professional baristas with decades of combined experience.', 1, 1),
(2, 'Truck',  'Fast Delivery',  'Free 2-day shipping on orders over $99. Same-day available in Lebanon.', 2, 1),
(3, 'Shield', '2-Year Warranty','Every machine is backed by a full 2-year manufacturer warranty.', 3, 1);

-- ─── team_members ────────────────────────────────────────────────────────────
CREATE TABLE `team_members` (
  `member_id`  int          NOT NULL,
  `full_name`  varchar(150) NOT NULL,
  `role`       varchar(100) DEFAULT NULL,
  `photo_url`  text,
  `sort_order` int          DEFAULT '0',
  `is_active`  tinyint(1)   DEFAULT '1',
  `created_at` timestamp    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;

-- Note: photo files are excluded from git (.gitignore). Add team photos to
-- uploads/team/ manually after cloning.
INSERT INTO `team_members` VALUES
(1, 'Talia Nassour', 'Owner',     '/uploads/team/talia-nassour-1781161941308.png',  1, 1, '2026-06-09 12:52:56'),
(2, 'Rodine Saade',  'Manager',   '/uploads/team/rodine-saade-1781161986218.png',   2, 1, '2026-06-09 12:52:56'),
(3, 'Raja Nassour',  'Assistant', '/uploads/team/raja-nassour-1781161956094.png',   3, 1, '2026-06-09 12:52:56'),
(4, 'Sami Saade',    'Technician','/uploads/team/sami-saade-1781161995605.png',     4, 1, '2026-06-09 12:52:56');

-- ─── Indexes ─────────────────────────────────────────────────────────────────
ALTER TABLE `admin_users`
  ADD PRIMARY KEY (`admin_id`),
  ADD UNIQUE KEY `email` (`email`);

ALTER TABLE `business_hours`
  ADD PRIMARY KEY (`hours_id`);

ALTER TABLE `categories`
  ADD PRIMARY KEY (`category_id`);

ALTER TABLE `contact_messages`
  ADD PRIMARY KEY (`message_id`);

ALTER TABLE `milestones`
  ADD PRIMARY KEY (`milestone_id`);

ALTER TABLE `newsletter_subscribers`
  ADD PRIMARY KEY (`subscriber_id`),
  ADD UNIQUE KEY `email` (`email`);

ALTER TABLE `products`
  ADD PRIMARY KEY (`product_id`),
  ADD KEY `category_id` (`category_id`);

ALTER TABLE `purchases`
  ADD PRIMARY KEY (`purchase_id`);

ALTER TABLE `purchase_items`
  ADD PRIMARY KEY (`item_id`),
  ADD KEY `purchase_id` (`purchase_id`),
  ADD KEY `product_id` (`product_id`);

ALTER TABLE `store`
  ADD PRIMARY KEY (`store_id`);

ALTER TABLE `store_features`
  ADD PRIMARY KEY (`feature_id`);

ALTER TABLE `team_members`
  ADD PRIMARY KEY (`member_id`);

-- ─── AUTO_INCREMENT ───────────────────────────────────────────────────────────
ALTER TABLE `admin_users`          MODIFY `admin_id`      int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;
ALTER TABLE `business_hours`       MODIFY `hours_id`      int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;
ALTER TABLE `categories`           MODIFY `category_id`   int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;
ALTER TABLE `contact_messages`     MODIFY `message_id`    int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;
ALTER TABLE `milestones`           MODIFY `milestone_id`  int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;
ALTER TABLE `newsletter_subscribers` MODIFY `subscriber_id` int NOT NULL AUTO_INCREMENT;
ALTER TABLE `purchases`            MODIFY `purchase_id`   int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;
ALTER TABLE `purchase_items`       MODIFY `item_id`       int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;
ALTER TABLE `store`                MODIFY `store_id`      int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;
ALTER TABLE `store_features`       MODIFY `feature_id`    int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;
ALTER TABLE `team_members`         MODIFY `member_id`     int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

-- ─── Foreign Keys ─────────────────────────────────────────────────────────────
ALTER TABLE `products`
  ADD CONSTRAINT `products_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`);

ALTER TABLE `purchase_items`
  ADD CONSTRAINT `purchase_items_ibfk_1` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`purchase_id`),
  ADD CONSTRAINT `purchase_items_ibfk_2` FOREIGN KEY (`product_id`)  REFERENCES `products`  (`product_id`);

COMMIT;
