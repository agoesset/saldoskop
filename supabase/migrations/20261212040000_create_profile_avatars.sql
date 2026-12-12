insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 262144, array['image/webp'])
on conflict (id) do nothing;

do $$
begin
    if not exists (
        select 1 from pg_policies
        where schemaname = 'storage' and tablename = 'objects'
            and policyname = 'Users manage their own profile avatar'
    ) then
        create policy "Users manage their own profile avatar"
            on storage.objects for all to authenticated
            using (
                bucket_id = 'profile-avatars'
                and name = ((select auth.uid())::text || '/avatar.webp')
            )
            with check (
                bucket_id = 'profile-avatars'
                and name = ((select auth.uid())::text || '/avatar.webp')
            );
    end if;
end;
$$;
