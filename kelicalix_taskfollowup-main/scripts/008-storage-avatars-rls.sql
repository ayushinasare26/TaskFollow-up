-- RLS policies for avatars storage bucket and user_profiles self-update
-- Ensures users can only write their own avatar files and update their own profile row

begin;

-- 1) Storage policies for bucket 'avatars'
-- storage.objects already uses RLS; add explicit policies

-- Allow public read for avatars (optional if already configured via dashboard)
do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Avatars public read'
  ) then
    create policy "Avatars public read"
      on storage.objects for select
      using ( bucket_id = 'avatars' );
  end if;
end $$;

-- Allow authenticated users to upload/update/delete only within their own folder `${auth.uid()}/...`
do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Avatars user can insert own path'
  ) then
    create policy "Avatars user can insert own path"
      on storage.objects for insert
      to authenticated
      with check (
        bucket_id = 'avatars'
        and split_part(name, '/', 1) = auth.uid()::text
      );
  end if;
end $$;

do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Avatars user can update own path'
  ) then
    create policy "Avatars user can update own path"
      on storage.objects for update
      to authenticated
      using (
        bucket_id = 'avatars'
        and split_part(name, '/', 1) = auth.uid()::text
      )
      with check (
        bucket_id = 'avatars'
        and split_part(name, '/', 1) = auth.uid()::text
      );
  end if;
end $$;

do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Avatars user can delete own path'
  ) then
    create policy "Avatars user can delete own path"
      on storage.objects for delete
      to authenticated
      using (
        bucket_id = 'avatars'
        and split_part(name, '/', 1) = auth.uid()::text
      );
  end if;
end $$;

-- 2) Ensure user_profiles allows self-updates
alter table if exists public.user_profiles enable row level security;
do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'user_profiles' and policyname = 'Users can update own profile'
  ) then
    create policy "Users can update own profile"
      on public.user_profiles for update
      using ( id = auth.uid() )
      with check ( id = auth.uid() );
  end if;
end $$;

commit;
