create table public.wallets (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    name text not null check (char_length(btrim(name)) between 1 and 40),
    owner_name text not null default '' check (char_length(owner_name) <= 60),
    tone text not null default 'blue' check (tone in ('blue', 'yellow')),
    opening_balance bigint not null default 0 check (opening_balance between -9007199254740991 and 9007199254740991),
    opening_date date not null default current_date,
    created_at timestamptz not null default now(),
    unique (user_id, id)
);

create table public.transactions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    wallet_id uuid,
    type text not null check (type in ('income', 'expense')),
    category text not null check (char_length(btrim(category)) between 1 and 80),
    transaction_date date not null,
    note text not null default '' check (char_length(note) <= 120),
    amount bigint not null check (amount between 1 and 9007199254740991),
    created_at timestamptz not null default now(),
    foreign key (user_id, wallet_id)
        references public.wallets (user_id, id) on delete set null (wallet_id)
);

create index transactions_user_date_idx on public.transactions (user_id, transaction_date desc);
create index transactions_wallet_date_idx on public.transactions (user_id, wallet_id, transaction_date);

alter table public.wallets enable row level security;
alter table public.transactions enable row level security;

revoke all on table public.wallets, public.transactions from public, anon, authenticated;
grant select, insert, update, delete on public.wallets, public.transactions to authenticated;

create policy "Users manage their own wallets"
    on public.wallets for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create policy "Users manage their own transactions"
    on public.transactions for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create view public.wallet_balances with (security_invoker = true) as
select
    w.id as wallet_id,
    w.user_id,
    w.opening_balance + coalesce(sum(
        case t.type when 'income' then t.amount when 'expense' then -t.amount end
    ), 0) as balance
from public.wallets as w
left join public.transactions as t
    on t.user_id = w.user_id
    and t.wallet_id = w.id
    and t.transaction_date >= w.opening_date
group by w.id;

revoke all on table public.wallet_balances from public, anon, authenticated;
grant select on public.wallet_balances to authenticated;
