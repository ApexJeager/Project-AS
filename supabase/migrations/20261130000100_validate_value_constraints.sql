-- Enforce the value rules from 20261130000000_value_constraints.sql on existing
-- rows too. They were added NOT VALID (new rows only); existing data was checked
-- and contains no violations, so they can now be validated.
-- Safe to re-run: only constraints that exist and are not yet validated are touched.

do $$
declare
  rule record;
begin
  for rule in
    select con.conrelid::regclass as table_name, con.conname
    from pg_constraint con
    where con.connamespace = 'public'::regnamespace
      and not con.convalidated
      and con.conname in (
        'users_role_check', 'users_color_group_check',
        'children_color_group_check', 'children_status_check', 'children_current_rank_check', 'children_points_check',
        'daily_gradings_date_check', 'daily_gradings_visitors_check', 'daily_gradings_points_check',
        'attendances_date_check', 'attendances_status_check',
        'monthly_reports_color_group_check', 'monthly_reports_month_check', 'monthly_reports_status_check',
        'monthly_reports_content_length_check'
      )
  loop
    execute format('alter table %s validate constraint %I', rule.table_name, rule.conname);
  end loop;
end $$;
