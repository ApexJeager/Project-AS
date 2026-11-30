-- Database-level rules for allowed values, as a second line of defence behind
-- the Express validation. Apply in the Supabase SQL editor.
--
-- Constraints are added NOT VALID: they are enforced for every new or updated
-- row, but existing rows are not checked, so this migration cannot fail on old
-- data. Once you have confirmed existing data is clean, you can run for example:
--   alter table public.children validate constraint children_status_check;

do $$
declare
  rule record;
begin
  for rule in
    select * from (values
      ('users', 'users_role_check',
        $c$check (role in ('Dev', 'Admin', 'Pilote', 'Co-Pilote', 'Helper'))$c$),
      ('users', 'users_color_group_check',
        $c$check (color_group is null or color_group in ('Red', 'Green', 'Yellow', 'Blue'))$c$),
      ('children', 'children_color_group_check',
        $c$check (color_group in ('Red', 'Green', 'Yellow', 'Blue'))$c$),
      ('children', 'children_status_check',
        $c$check (status in ('Recruit', 'Qualified Astronaute'))$c$),
      ('children', 'children_current_rank_check',
        $c$check (current_rank in ('Recruit', 'Astronaute', 'Apprenti', 'Sentinelle', 'Éclaireur', 'Explorateur',
          'Pionnier', 'Navigateur', 'Capitaine', 'Commandant', 'Garde d''Honneur', 'Chevalier Céleste',
          'Ambassadeur', 'Sentinelle Stellaire', 'Légat Céleste', 'Maître de Mission', 'Grand Commandeur',
          'Amiral Suprême'))$c$),
      ('children', 'children_points_check',
        $c$check (total_accumulated_points >= 0)$c$),
      ('daily_gradings', 'daily_gradings_date_check',
        $c$check (date ~ '^\d{4}-\d{2}-\d{2}$')$c$),
      ('daily_gradings', 'daily_gradings_visitors_check',
        $c$check (visitors_count between 0 and 100)$c$),
      ('daily_gradings', 'daily_gradings_points_check',
        $c$check (total_day_points >= 0)$c$),
      ('attendances', 'attendances_date_check',
        $c$check (date ~ '^\d{4}-\d{2}-\d{2}$')$c$),
      ('attendances', 'attendances_status_check',
        $c$check (status in ('Present', 'Absent'))$c$),
      ('monthly_reports', 'monthly_reports_color_group_check',
        $c$check (color_group in ('Red', 'Green', 'Yellow', 'Blue'))$c$),
      ('monthly_reports', 'monthly_reports_month_check',
        $c$check (month_year ~ '^\d{4}-(0[1-9]|1[0-2])$')$c$),
      ('monthly_reports', 'monthly_reports_status_check',
        $c$check (status in ('Draft', 'Submitted', 'Reviewed'))$c$),
      ('monthly_reports', 'monthly_reports_content_length_check',
        $c$check (char_length(content) <= 50000)$c$)
    ) as rules(table_name, constraint_name, definition)
  loop
    if not exists (
      select 1 from pg_constraint
      where conname = rule.constraint_name
        and conrelid = format('public.%I', rule.table_name)::regclass
    ) then
      execute format('alter table public.%I add constraint %I %s not valid',
        rule.table_name, rule.constraint_name, rule.definition);
    end if;
  end loop;
end $$;

-- Speeds up the "one report per group and month" lookup done by the server.
-- (Not unique, because older duplicate reports may still exist.)
create index if not exists monthly_reports_group_month_idx
  on public.monthly_reports (color_group, month_year);
