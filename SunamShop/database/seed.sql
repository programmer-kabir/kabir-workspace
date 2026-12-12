-- ========================================================
-- SUNAM SHOP — Seed Data for Sunamganj Sadar
-- Location: Sunamganj Sadar, Bangladesh
-- Encoding: UTF-8 Unicode (utf8mb4_unicode_ci)
-- ========================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Roles
INSERT INTO `roles` (`id`, `name`, `display_name`, `description`) VALUES
(1, 'SUPER_ADMIN', 'সুপার অ্যাডমিন', 'সিস্টেম সুপার অ্যাডমিনিস্ট্রেটর — পূর্ণ নিয়ন্ত্রণ'),
(2, 'ADMIN', 'অ্যাডমিন', 'অ্যাডমিন — অপারেশন ও ক্যাটালগ ম্যানেজার'),
(3, 'STORE_MANAGER', 'স্টোর ম্যানেজার', 'স্টোর ম্যানেজার — ইনভেন্টরি ও সোর্সিং'),
(4, 'DELIVERY_STAFF', 'ডেলিভারি রাইডার', 'ডেলিভারি রাইডার — রাইডার অ্যাপ ও ক্যাশ কালেকশন'),
(5, 'CUSTOMER', 'কাস্টমার', 'সাধারণ কাস্টমার — কেনাকাটা ও ট্র্যাকিং');

-- 2. Users (Bcrypt hashes: AdminPassword123#, SecurePassword123, RiderPassword123#)
INSERT INTO `users` (`id`, `role_id`, `phone`, `full_name`, `email`, `password_hash`, `status`, `is_phone_verified`) VALUES
(1, 1, '01700000000', 'সুনাম শপ অ্যাডমিন (Admin)', 'admin@sunamshop.com', '$2y$12$vkKLtTpKIVcZW449svwPvOHXqrSK5hfU1ZIUdK/sT7UNpNEtuWwjG', 'ACTIVE', 1),
(2, 5, '01712345678', 'মোঃ রফিকুল ইসলাম', 'rafiq@example.com', '$2y$12$PjPcivmwXHGDppKjgZENZ.qIRLsmf0GnYsVsdJv.uZeCAtyY14hp.', 'ACTIVE', 1),
(3, 4, '01711112233', 'শফিক মিয়া (রাইডার ১)', 'shafiq@sunamshop.com', '$2y$12$1UtwTh3krDn0iQUyduVx2.vJaF6aNSRm8O0r7uQB651p5KDMshCsm', 'ACTIVE', 1),
(4, 4, '01722223344', 'কামাল হোসেন (রাইডার ২)', 'kamal@sunamshop.com', '$2y$12$1UtwTh3krDn0iQUyduVx2.vJaF6aNSRm8O0r7uQB651p5KDMshCsm', 'ACTIVE', 1);

-- 3. Delivery Zones
INSERT INTO `delivery_zones` (`id`, `zone_name_bn`, `zone_name_en`, `slug`, `delivery_charge`, `min_order_amount`, `estimated_delivery_time`, `display_order`, `is_active`) VALUES
(1, 'সুনামগঞ্জ পৌরসভা (সদর কোর জোন)', 'Sunamganj Pouroshova (Core Sadar)', 'sadar-core', 30.00, 200.00, '৩০-৪৫ মিনিট', 1, 1),
(2, 'সুনামগঞ্জ শহরতলী ও বর্ধিত এলাকা', 'Sunamganj Suburbs & Extended Area', 'sadar-extended', 50.00, 300.00, '৪৫-৬০ মিনিট', 2, 1);

-- 4. Delivery Zone Areas
INSERT INTO `delivery_zone_areas` (`id`, `delivery_zone_id`, `area_name_bn`, `area_name_en`, `postal_code`, `is_active`) VALUES
(1, 1, 'হাসন নগর', 'Hason Nagar', '3000', 1),
(2, 1, 'পুরাতন জেল রোড', 'Puraton Jail Road', '3000', 1),
(3, 1, 'নতুনপাড়া', 'Notunpara', '3000', 1),
(4, 1, 'জগন্নাথবাড়ি রোড', 'Jagannathbari Road', '3000', 1),
(5, 1, 'হাসন রাজা গলি', 'Hason Raja Goli', '3000', 1),
(6, 1, 'ষোলঘর', 'Shologhor', '3000', 1),
(7, 1, 'উকিলপাড়া', 'Ukilpara', '3000', 1),
(8, 1, 'আরপিননগর', 'Arpinnagar', '3000', 1),
(9, 2, 'শান্তিগঞ্জ সংযোগ মোড়', 'Shantiganj Link Point', '3000', 1),
(10, 2, 'ওয়েজখালী', 'Oyezkhali', '3000', 1),
(11, 2, 'সুরমা ব্রিজ সংলগ্ন', 'Surma Bridge Area', '3000', 1),
(12, 2, 'মল্লিকপুর', 'Mollikpur', '3000', 1);

-- 5. Categories (9 categories matching Customer Storefront)
INSERT INTO `categories` (`id`, `parent_id`, `name_bn`, `name_en`, `slug`, `icon`, `image`, `display_order`, `is_active`) VALUES
(1, NULL, 'চাল, ডাল ও আটা', 'Rice, Lentils & Flour', 'rice-lentils-flour', 'wheat', '🌾', 1, 1),
(2, NULL, 'তেল ও রান্নার মসলা', 'Oil & Spices', 'oil-spices', 'droplet', '🧂', 2, 1),
(3, NULL, 'তাজা মাছ (হাওর ও নদী)', 'Fresh Fish (River Catch)', 'fresh-fish', 'fish', '🐟', 3, 1),
(4, NULL, 'তাজা মাংস ও মুরগি', 'Fresh Meat & Chicken', 'meat-poultry', 'beef', '🍗', 4, 1),
(5, NULL, 'তাজা শাকসবজি', 'Fresh Vegetables', 'fresh-vegetables', 'salad', '🥦', 5, 1),
(6, NULL, 'তাজা ফলমূল', 'Fresh Fruits', 'fruits', 'apple', '🍎', 6, 1),
(7, NULL, 'দুধ ও ফার্মের ডিম', 'Milk, Dairy & Eggs', 'milk-eggs', 'milk', '🥛', 7, 1),
(8, NULL, 'স্ন্যাকস ও পানীয়', 'Snacks & Beverages', 'snacks-beverages', 'coffee', '🥤', 8, 1),
(9, NULL, 'টয়লেট্রিস ও গৃহস্থালি', 'Toiletries & Household', 'household-goods', 'sparkles', '🧼', 9, 1);

-- 6. Products (selling_price = regular price, discount_price = promotional lower price, cost_price = purchase cost)
INSERT INTO `products` (`id`, `category_id`, `name_bn`, `name_en`, `slug`, `sku`, `unit`, `selling_price`, `discount_price`, `cost_price`, `stock_quantity`, `sourcing_type`, `is_variable_weight`, `weight_tolerance_percentage`, `availability_status`, `is_featured`, `description_bn`, `description_en`) VALUES
(1, 3, 'তাজা রুই মাছ (সুরমা নদী ও হাওর)', 'Fresh Ruhi Fish (Medium Size)', 'fresh-ruhi-fish', 'FISH-RUHI-001', 'KG', 420.00, 380.00, 320.00, 25.00, 'LOCAL_MARKET', 1, 10.00, 'IN_STOCK', 1, 'সুরমা নদী ও স্থানীয় হাওর থেকে সকালের তাজা ধরা মাছ। অর্ডারের পর বাজার থেকে সংগ্রহ করে কেটে বা আস্ত ডেলিভারি দেওয়া হয়।', 'Fresh local river and haor catch from Sunamganj. Weight may slightly vary upon actual scaling.'),
(2, 4, 'দেশি মুরগি (লাইভ ড্রেসড)', 'Deshi Chicken (Live Dressed)', 'deshi-chicken-live', 'MEAT-CHICK-001', 'KG', 480.00, 450.00, 390.00, 18.00, 'LOCAL_MARKET', 1, 10.00, 'IN_STOCK', 1, 'সুনামগঞ্জ সদরের দেশি মুরগি। লাইভ ওজন মেপে পরিষ্কার করে ড্রেসিং করে দেওয়া হয়।', 'Authentic local deshi chicken. Dressed fresh upon receiving your order.'),
(3, 1, 'মিনিকেট চাল প্রিমিয়াম (৫ কেজি ব্যাগ)', 'Miniket Rice Premium (5kg Bag)', 'miniket-rice-premium-5kg', 'RICE-MINI-005', 'PACKET', 380.00, 360.00, 320.00, 80.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 1, 'ঝরঝরে চিকন মিনিকেট চাল, ১০০% পরিষ্কার ও ধুলামুক্ত। নিজস্ব ওয়্যারহাউজ স্টক।', 'Premium quality slender miniket rice 5kg pack from warehouse stock.'),
(4, 2, 'তীর খাঁটি সরিষার তেল ১ লিটার', 'Teer Pure Mustard Oil 1L', 'teer-mustard-oil-1l', 'OIL-TEER-001', 'LITER', 275.00, 260.00, 230.00, 50.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 1, 'খাঁটি ঝাঁঝালো সরিষার তেল বোতল। রান্নায় ঐতিহ্যবাহী স্বাদ।', 'Original bottled pure mustard oil 1 liter bottle.'),
(5, 3, 'তাজা বোয়াল মাছ (হাওর স্পেশাল)', 'Fresh Haor Boal Fish', 'fresh-haor-boal-fish', 'FISH-BOAL-001', 'KG', 650.00, NULL, 540.00, 12.00, 'LOCAL_MARKET', 1, 10.00, 'IN_STOCK', 1, 'টাঙ্গুয়ার হাওর ও সুরমা নদীর দেশি বোয়াল মাছ। অনন্য স্বাদ।', 'Fresh local boal fish from Sunamganj haor.'),
(6, 7, 'তাজা লাল ডিম (১ ডজন)', 'Fresh Farm Red Eggs (1 Dozen)', 'fresh-farm-eggs-12pcs', 'EGG-FARM-001', 'DOZEN', 155.00, 145.00, 125.00, 120.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 1, 'ফার্মের ফ্রেশ ডিম, প্রতিটি সাবধানে প্যাকেজিং করে পাঠানো হয়।', 'Freshly collected poultry eggs packaged safely.'),
(7, 5, 'দেশি গোল আলু (নতুন)', 'Fresh Deshi Potato', 'fresh-deshi-potato', 'VEG-POTA-001', 'KG', 40.00, 35.00, 26.00, 150.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 1, 'নতুন দেশি লাল গোল আলু, পরিষ্কার ও তাজা।', 'Fresh local potato 1kg.'),
(8, 5, 'দেশি লাল টমেটো (পাকা)', 'Fresh Ripe Tomato', 'fresh-ripe-tomato', 'VEG-TOMA-001', 'KG', 70.00, 60.00, 45.00, 60.00, 'LOCAL_MARKET', 1, 10.00, 'IN_STOCK', 1, 'সকালের বাজার থেকে আনা লাল পাকা তাজা টমেটো।', 'Fresh juicy ripe tomatoes directly sourced from bazaar.'),
(9, 1, 'চিনিগুঁড়া সুগন্ধি চাল (১ কেজি)', 'Chinigura Aromatic Rice 1kg', 'chinigura-rice-1kg', 'RICE-CHIN-001', 'KG', 165.00, 150.00, 128.00, 65.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 1, 'পোলাও ও বিরিয়ানির জন্য সেরা সুগন্ধি চিনিগুঁড়া চাল ১ কেজি প্যাক।', 'Aromatic premium Chinigura rice 1kg sealed pack.'),
(10, 2, 'রূপচাঁদা সয়াবিন তেল ২ লিটার', 'Rupchanda Fortified Soybean Oil 2L', 'rupchanda-soybean-oil-2l', 'OIL-RUP-002', 'LITER', 380.00, 365.00, 338.00, 45.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 1, 'ভিটামিন-এ সমৃদ্ধ খাঁটি সয়াবিন তেল ২ লিটার বোতল।', 'Vitamin-A fortified Rupchanda soybean oil 2L bottle.'),
(11, 6, 'তাজা মাল্টা (মিষ্টি বাছাই)', 'Fresh Sweet Malta (1kg)', 'fresh-sweet-malta', 'FRT-MALT-001', 'KG', 240.00, 210.00, 175.00, 30.00, 'LOCAL_MARKET', 1, 10.00, 'IN_STOCK', 0, 'রসালো ও মিষ্টি তাজা মাল্টা ফল, বাছাইকৃত সেরা মান।', 'Juicy and sweet fresh malta 1kg.'),
(12, 8, 'ইস্পাহানি মির্জাপুর চা পাতা (৪০০ গ্রাম)', 'Ispahani Mirzapore Tea (400g)', 'ispahani-mirzapore-tea-400g', 'SNK-TEA-400', 'PACKET', 215.00, 198.00, 172.00, 70.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 0, 'কড়া লিকার ও মনমাতানো সুবাসের ইস্পাহানি চা পাতা।', 'Classic rich blend Ispahani Mirzapore tea 400g pack.'),
(13, 9, 'ডেটল অরিজিনাল সাবান (১২৫ গ্রাম)', 'Dettol Original Soap (125g)', 'dettol-original-soap-125g', 'HH-DET-125', 'PIECE', 60.00, 55.00, 46.00, 90.00, 'OWN_STOCK', 0, 0.00, 'IN_STOCK', 0, 'জীবাণু থেকে সুরক্ষায় ডেটল অরিজিনাল বাথ সোপ।', 'Everyday germ protection Dettol original soap bar 125g.');

-- 7. Product Images
INSERT INTO `product_images` (`id`, `product_id`, `image_url`, `alt_text_bn`, `alt_text_en`, `is_primary`, `display_order`) VALUES
(1, 1, 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=500&auto=format&fit=crop&q=60', 'তাজা রুই মাছ', 'Fresh Ruhi Fish', 1, 1),
(2, 2, 'https://images.unsplash.com/photo-1587593810167-a84920ea0781?w=500&auto=format&fit=crop&q=60', 'দেশি মুরগি', 'Deshi Chicken', 1, 1),
(3, 3, 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=60', 'মিনিকেট চাল', 'Miniket Rice', 1, 1),
(4, 4, 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=60', 'সরিষার তেল', 'Mustard Oil', 1, 1),
(5, 5, 'https://images.unsplash.com/photo-1534043464124-3be32fe00099?w=500&auto=format&fit=crop&q=60', 'বোয়াল মাছ', 'Haor Boal Fish', 1, 1),
(6, 6, 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?w=500&auto=format&fit=crop&q=60', 'লাল ডিম', 'Farm Eggs', 1, 1),
(7, 7, 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=500&auto=format&fit=crop&q=60', 'দেশি গোল আলু', 'Deshi Potato', 1, 1),
(8, 8, 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&auto=format&fit=crop&q=60', 'পাকা টমেটো', 'Ripe Tomato', 1, 1),
(9, 9, 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?w=500&auto=format&fit=crop&q=60', 'চিনিগুঁড়া চাল', 'Chinigura Rice', 1, 1),
(10, 10, 'https://images.unsplash.com/photo-1620706857370-e1b9770e8bb1?w=500&auto=format&fit=crop&q=60', 'সয়াবিন তেল', 'Soybean Oil', 1, 1),
(11, 11, 'https://images.unsplash.com/photo-1557800636-894a64c1696f?w=500&auto=format&fit=crop&q=60', 'তাজা মাল্টা', 'Fresh Malta', 1, 1),
(12, 12, 'https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=500&auto=format&fit=crop&q=60', 'চা পাতা', 'Ispahani Tea', 1, 1),
(13, 13, 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?w=500&auto=format&fit=crop&q=60', 'ডেটল সাবান', 'Dettol Soap', 1, 1);

-- 7b. Product Variants
INSERT INTO `product_variants` (`id`, `product_id`, `variant_name_bn`, `variant_name_en`, `sku`, `unit_value`, `unit`, `price`, `discount_price`, `stock_quantity`) VALUES
(1, 1, '১ কেজি (মাঝারি)', '1 KG (Medium)', 'FISH-RUHI-1KG', 1.00, 'KG', 420.00, 380.00, 25.00),
(2, 1, '১.৫ কেজি (আস্ত)', '1.5 KG (Whole)', 'FISH-RUHI-1.5KG', 1.50, 'KG', 630.00, 560.00, 15.00),
(3, 3, '৫ কেজি বস্তা', '5 KG Pack', 'RICE-MINI-5KG', 5.00, 'KG', 380.00, 360.00, 80.00),
(4, 3, '২৫ কেজি বস্তা', '25 KG Sack', 'RICE-MINI-25KG', 25.00, 'KG', 1850.00, 1750.00, 20.00);

-- 8. Suppliers
INSERT INTO `suppliers` (`id`, `name_bn`, `name_en`, `phone`, `market_location`, `current_balance`, `is_active`) VALUES
(1, 'রহিম উদ্দিন মৎস্য আড়ৎ', 'Rahim Uddin Fish Trading', '01712000111', 'পুরাতন বাজার, সুনামগঞ্জ সদর', 0.00, 1),
(2, 'জালাল মিয়া মাংসের ঘর', 'Jalal Mia Meat Shop', '01712000222', 'নতুন বাজার, সুনামগঞ্জ সদর', 0.00, 1),
(3, 'মেসার্স সাহা ব্রাদার্স (মুদি পাইকারি)', 'M/S Saha Brothers Wholesale', '01712000333', 'পুরাতন বাজার, সুনামগঞ্জ সদর', 0.00, 1);

-- 9. Supplier Categories
INSERT INTO `supplier_categories` (`supplier_id`, `category_id`) VALUES
(1, 3), -- Fish
(2, 4), -- Meat
(3, 1), -- Rice & Flour
(3, 2); -- Oil & Spices

-- 10. Initial Warehouse Inventory (ALL OWN_STOCK products)
INSERT INTO `inventory` (`product_id`, `current_stock`, `reserved_stock`, `available_stock`, `reorder_threshold`) VALUES
(3, 80.00, 0.00, 80.00, 10.00),
(4, 50.00, 0.00, 50.00, 8.00),
(6, 120.00, 0.00, 120.00, 20.00),
(7, 150.00, 0.00, 150.00, 25.00),
(9, 65.00, 0.00, 65.00, 10.00),
(10, 45.00, 0.00, 45.00, 8.00),
(12, 70.00, 0.00, 70.00, 10.00),
(13, 90.00, 0.00, 90.00, 15.00);

-- 11. Application Settings
INSERT INTO `settings` (`setting_key`, `setting_value`, `description`) VALUES
('store_name_bn', 'সুনাম শপ', 'স্টোরের বাংলা নাম'),
('store_name_en', 'Sunam Shop', 'স্টোরের ইংরেজি নাম'),
('store_phone', '01700000000', 'কাস্টমার কেয়ার হেল্পলাইন'),
('store_location', 'সুনামগঞ্জ সদর, বাংলাদেশ', 'অপারেশনাল সদর দপ্তর'),
('delivery_fee_sadar_core', '30.00', 'সুনামগঞ্জ সদর কোর পৌর এলাকা ডেলিভারি চার্জ'),
('delivery_fee_sadar_suburb', '50.00', 'সদর বর্ধিত এলাকা ডেলিভারি চার্জ'),
('max_weight_tolerance_pct', '10.00', 'মাছ ও মাংসের ওজন পরিবর্তনের সর্বোচ্চ অনুমোদনযোগ্য সীমা (%)');

SET FOREIGN_KEY_CHECKS = 1;
