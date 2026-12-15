create table public.categories (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    id text not null check (char_length(btrim(id)) between 1 and 80),
    type text not null check (type in ('income', 'expense')),
    name text not null check (char_length(btrim(name)) between 1 and 40),
    icon text not null check (icon ~ '^[a-z0-9-]+[.]svg$' and char_length(icon) <= 80),
    archived boolean not null default false,
    created_at timestamptz not null default now(),
    primary key (user_id, id)
);

alter table public.categories enable row level security;
revoke all on table public.categories from public, anon, authenticated;
grant select, insert on public.categories to authenticated;
grant update (name, icon, archived) on public.categories to authenticated;

create policy "Users manage their own categories"
    on public.categories for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);
