create table public.wallet_transfers (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    from_wallet_id uuid not null,
    to_wallet_id uuid not null,
    transaction_date date not null,
    note text not null default '' check (char_length(note) <= 120),
    amount bigint not null check (amount between 1 and 9007199254740991),
    created_at timestamptz not null default now(),
    check (from_wallet_id <> to_wallet_id),
    foreign key (user_id, from_wallet_id) references public.wallets (user_id, id),
    foreign key (user_id, to_wallet_id) references public.wallets (user_id, id)
);

create index wallet_transfers_from_wallet_idx on public.wallet_transfers (user_id, from_wallet_id, transaction_date);
create index wallet_transfers_to_wallet_idx on public.wallet_transfers (user_id, to_wallet_id, transaction_date);

alter table public.wallet_transfers enable row level security;
revoke all on table public.wallet_transfers from public, anon, authenticated;
grant select, insert, update, delete on public.wallet_transfers to authenticated;

create policy "Users manage their own wallet transfers"
    on public.wallet_transfers for all to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

create or replace view public.wallet_balances with (security_invoker = true) as
select
    w.id as wallet_id,
    w.user_id,
    w.opening_balance + coalesce(sum(m.amount), 0) as balance
from public.wallets as w
left join (
    select user_id, wallet_id, transaction_date, false as is_transfer,
        case type when 'income' then amount else -amount end as amount
    from public.transactions
    union all
    select user_id, from_wallet_id, transaction_date, true, -amount from public.wallet_transfers
    union all
    select user_id, to_wallet_id, transaction_date, true, amount from public.wallet_transfers
) as m
    on m.user_id = w.user_id
    and m.wallet_id = w.id
    and (m.is_transfer or m.transaction_date >= w.opening_date)
group by w.id;
