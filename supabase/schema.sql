-- ============================================================================
-- بقالة أبو حبيبة — Supabase SQL Schema & Row Level Security (RLS)
-- ============================================================================
-- انسخ هذا الملف وشغّله مرة واحدة داخل:
-- Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- ملاحظة التخزين: يُنشئ السكربت أدناه بcket store-assets للصور،
-- مع صلاحية قراءة عامة للزائرين وكتابة للمدير الموثّق فقط.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. جدول التصنيفات (جديد)
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  image_url text,
  sub_categories jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists "Public read categories" on public.categories;
drop policy if exists "Authenticated owner write categories" on public.categories;

create policy "Public read categories"
  on public.categories
  for select
  to anon, authenticated
  using (true);

create policy "Authenticated owner write categories"
  on public.categories
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- تحديث updated_at تلقائياً للتصنيفات
create or replace function public.handle_categories_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row
  execute function public.handle_categories_updated_at();
alter table public.categories add column if not exists slug text;
alter table public.categories add column if not exists sub_categories jsonb not null default '[]'::jsonb;
alter table public.categories add column if not exists is_active boolean not null default true;

-- ----------------------------------------------------------------------------
-- 2. جدول المنتجات (محدّث)
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  size text,
  category text not null,
  sub_category text,
  pricing_type text not null default 'fixed' check (pricing_type in ('fixed', 'weight')),
  price numeric(10, 2) not null check (price >= 0),
  units text[] not null default array['قطعة']::text[] check (array_length(units, 1) >= 1),
  unit_multipliers jsonb not null default '{}'::jsonb,
  order_count integer not null default 0 check (order_count >= 0),
  search_keywords text[] not null default '{}'::text[],
  in_stock boolean not null default true,
  is_popular boolean not null default false,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ترقية آمنة للجداول القائمة مسبقاً
alter table public.products add column if not exists size text;
alter table public.products add column if not exists sub_category text;
alter table public.products add column if not exists is_popular boolean not null default false;
alter table public.products add column if not exists order_count integer not null default 0;
alter table public.products add column if not exists search_keywords text[] not null default '{}'::text[];

-- إزالة قفل التصنيفات الخمسة الثابتة (تصنيف ديناميكي من جدول categories)
alter table public.products drop constraint if exists products_category_check;

create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_sub_category on public.products (sub_category);
create index if not exists idx_products_is_popular on public.products (is_popular);
create index if not exists idx_products_in_stock on public.products (in_stock);
create index if not exists idx_products_created_at on public.products (created_at desc);
create index if not exists idx_products_order_count on public.products (order_count desc);
-- 2. تحديث updated_at تلقائياً للمنتجات
create or replace function public.handle_products_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row
  execute function public.handle_products_updated_at();

-- 3. تفعيل الحماية (Row Level Security) للمنتجات
alter table public.products enable row level security;

drop policy if exists "Public read products" on public.products;
drop policy if exists "Authenticated owner insert products" on public.products;
drop policy if exists "Authenticated owner update products" on public.products;
drop policy if exists "Authenticated owner delete products" on public.products;

create policy "Public read products"
  on public.products
  for select
  to anon, authenticated
  using (true);

create policy "Authenticated owner insert products"
  on public.products
  for insert
  to authenticated
  with check (auth.role() = 'authenticated');

create policy "Authenticated owner update products"
  on public.products
  for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Authenticated owner delete products"
  on public.products
  for delete
  to authenticated
  using (auth.role() = 'authenticated');

-- ----------------------------------------------------------------------------
-- 3. جدول إعدادات المتجر (محدّث: store_info + payment_methods)
-- ----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id text primary key default 'default',
  store_info jsonb not null default '{}'::jsonb,
  payment_methods jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.store_settings enable row level security;

drop policy if exists "Public read store_settings" on public.store_settings;
drop policy if exists "Authenticated owner write store_settings" on public.store_settings;

create policy "Public read store_settings"
  on public.store_settings
  for select
  to anon, authenticated
  using (true);

create policy "Authenticated owner write store_settings"
  on public.store_settings
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create or replace function public.handle_store_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row
  execute function public.handle_store_settings_updated_at();

-- ----------------------------------------------------------------------------
-- 4. جدول المفاتيح المحسوبة (لمنع احتساب نفس الطلب مرتين)
-- ----------------------------------------------------------------------------
create table if not exists public.counted_orders (
  order_key text primary key,
  created_at timestamptz not null default now()
);

alter table public.counted_orders enable row level security;

drop policy if exists "Public read counted_orders" on public.counted_orders;
drop policy if exists "Authenticated owner write counted_orders" on public.counted_orders;

create policy "Public read counted_orders"
  on public.counted_orders
  for select
  to anon, authenticated
  using (true);

create policy "Authenticated owner write counted_orders"
  on public.counted_orders
  for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ----------------------------------------------------------------------------
-- 5. دوال RPC لإحصاءات الطلبات
-- ----------------------------------------------------------------------------
create or replace function public.record_order_popularity(p_order_key text, p_product_ids text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product_id text;
  v_uuid uuid;
begin
  if length(p_order_key) > 120 then
    raise exception ' Order key exceeds maximum length of 120 characters.';
  end if;

  if array_length(p_product_ids, 1) > 100 then
    raise exception ' Too many product IDs. Maximum 100 allowed.';
  end if;

  -- سجل مفتاح الطلب جديداً؛ إذا كان موجوداً مسبقاً، لا تُحسب الطلب مرة أخرى
  insert into public.counted_orders (order_key) values (p_order_key)
  on conflict (order_key) do nothing;

  if found then
    foreach v_product_id in array p_product_ids loop
      begin
        v_uuid := v_product_id::uuid;
        update public.products
        set order_count = order_count + 1
        where id = v_uuid;
      exception when others then
        -- تجاهل المعرفات التي ليست UUID صالحة
      end;
    end loop;
  end if;
end;
$$;

create or replace function public.reset_order_counts()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products
  set order_count = 0;
end;
$$;

grant execute on function public.record_order_popularity(text, text[]) to anon, authenticated;
grant execute on function public.reset_order_counts() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Storage bucket(store-assets) وصلاحياته
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('store-assets', 'store-assets', true)
on conflict (id) do nothing;

-- صلاحية القراءة العامة للزائرين
drop policy if exists "Public read store-assets" on storage.objects;
create policy "Public read store-assets"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'store-assets');

-- رفع الملفات للمدير الموثّق
drop policy if exists "Authenticated owner insert store-assets" on storage.objects;
create policy "Authenticated owner insert store-assets"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'store-assets');

-- تعديل الملفات للمدير الموثّق
drop policy if exists "Authenticated owner update store-assets" on storage.objects;
create policy "Authenticated owner update store-assets"
on storage.objects
for update
to authenticated
using (bucket_id = 'store-assets')
with check (bucket_id = 'store-assets');

-- حذف الملفات للمدير الموثّق
drop policy if exists "Authenticated owner delete store-assets" on storage.objects;
create policy "Authenticated owner delete store-assets"
on storage.objects
for delete
to authenticated
using (bucket_id = 'store-assets');
